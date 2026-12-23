import { Router } from 'express'
import User from '../models/User.js'
import { protect, restrictTo } from '../middleware/auth.js'
import { wrap, httpError } from '../middleware/error.js'
import { encrypt } from '../utils/secret.js'

// Where a student wants refunds sent when the gateway cannot return the money automatically.
const view = (p) => p?.method ? { method: p.method, upiId: p.upiId || '', accountHolder: p.accountHolder || '', bankName: p.bankName || '', ifsc: p.ifsc || '', hasAccount: !!p.accountNumber } : null
const r = Router()
r.use(protect, restrictTo('student'))
r.get('/', wrap(async (req, res) => {
  const u = await User.findById(req.user._id).select('+payout')
  res.json({ payout: view(u.payout) })
}))
r.put('/', wrap(async (req, res) => {
  const { method } = req.body, u = await User.findById(req.user._id).select('+payout')
  let payout
  if (method === 'upi') {
    const upiId = String(req.body.upiId || '').trim()
    if (!/^[\w.\-]{2,64}@[a-zA-Z]{2,32}$/.test(upiId)) throw httpError(400, 'Enter a valid UPI ID, like name@bank')
    payout = { method, upiId }
  } else if (method === 'bank') {
    const accountHolder = String(req.body.accountHolder || '').trim(), ifsc = String(req.body.ifsc || '').trim().toUpperCase()
    const bankName = String(req.body.bankName || '').trim().slice(0, 60), acc = String(req.body.accountNumber || '').replace(/\s/g, '')
    if (accountHolder.length < 2 || accountHolder.length > 80) throw httpError(400, 'Enter the account holder name')
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) throw httpError(400, 'Enter a valid 11-character IFSC code')
    let accountNumber = u.payout?.method === 'bank' ? u.payout.accountNumber : undefined // keep the saved number if not re-entered
    if (acc) { if (!/^\d{9,18}$/.test(acc)) throw httpError(400, 'Account number must be 9 to 18 digits'); accountNumber = encrypt(acc) }
    if (!accountNumber) throw httpError(400, 'Enter your account number')
    payout = { method, accountHolder, bankName, ifsc, accountNumber }
  } else throw httpError(400, 'Choose UPI or bank account')
  const saved = await User.findByIdAndUpdate(req.user._id, { payout, payoutMethod: method }, { new: true }).select('+payout')
  res.json({ payout: view(saved.payout) })
}))
r.delete('/', wrap(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $unset: { payout: 1 }, payoutMethod: '' })
  res.json({ message: 'Refund details removed' })
}))
export default r
