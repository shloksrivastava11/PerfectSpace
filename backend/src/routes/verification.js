import { Router } from 'express'
import multer from 'multer'
import User, { VERIFY_ROLES, ID_TYPES } from '../models/User.js'
import IdDocument from '../models/IdDocument.js'
import { protect, restrictTo } from '../middleware/auth.js'
import { wrap, httpError } from '../middleware/error.js'

// Check the real file signature, not just the name/mimetype the browser sent.
const SIGNATURES = [
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/png', (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))],
  ['image/webp', (b) => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP'],
  ['application/pdf', (b) => b.subarray(0, 5).toString('latin1') === '%PDF-'],
]
const sniff = (buf) => SIGNATURES.find(([, ok]) => ok(buf))?.[0]
const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } })
const r = Router()

// Student uploads (or re-uploads after a rejection) an ID document -> status becomes "pending"
r.post('/', protect, restrictTo(...VERIFY_ROLES), up.single('document'), wrap(async (req, res) => {
  if (req.user.verificationStatus === 'verified') throw httpError(400, 'Your account is already verified')
  if (!req.file) throw httpError(400, 'Please choose a document to upload')
  if (!ID_TYPES.includes(req.body.docType)) throw httpError(400, 'Choose a valid document type')
  const contentType = sniff(req.file.buffer)
  if (!contentType) throw httpError(400, 'Only JPG, PNG, WebP or PDF files are allowed')
  await IdDocument.findOneAndUpdate({ user: req.user._id }, { data: req.file.buffer, contentType }, { upsert: true, setDefaultsOnInsert: true })
  const user = await User.findByIdAndUpdate(req.user._id, { verificationStatus: 'pending', idDocType: req.body.docType, verificationNote: '', $unset: { verifiedAt: 1 } }, { new: true })
  res.status(201).json({ user })
}))

// The document is visible only to its owner and to admins
r.get('/:userId/document', protect, wrap(async (req, res) => {
  if (req.user.role !== 'admin' && String(req.user._id) !== req.params.userId) throw httpError(403, 'You do not have permission to do this')
  const d = await IdDocument.findOne({ user: req.params.userId })
  if (!d) throw httpError(404, 'No document uploaded')
  res.set({ 'Content-Type': d.contentType, 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store' })
  res.send(d.data)
}))
export default r
