import User, { VERIFY_ROLES } from '../models/User.js'
import IdDocument from '../models/IdDocument.js'
import Property from '../models/Property.js'
import Booking from '../models/Booking.js'
import Review from '../models/Review.js'
import Wishlist from '../models/Wishlist.js'
import { wrap, httpError } from '../middleware/error.js'
import { refreshRating } from './reviewController.js'
import { refundAndClean, startRefund, gatewayLive } from '../utils/refund.js'
import { decrypt } from '../utils/secret.js'
import Conversation from '../models/Conversation.js'
import Message from '../models/Message.js'
import PartnerPost from '../models/PartnerPost.js'
import Settings from '../models/Settings.js'
import { validateSettings, PolicyError } from '../services/policy.js'
import { record } from '../services/ledger.js'
const pop = (q) => q.populate('owner', 'name email phone')
export const dashboard = wrap(async (req, res) => {
  const [users, owners, properties, pending, bookings, active, byStatus, byCity, pendingVerifications, pendingRefunds] = await Promise.all([
    User.countDocuments({ role: 'student' }), User.countDocuments({ role: 'owner' }), Property.countDocuments(),
    Property.countDocuments({ approvalStatus: 'pending' }), Booking.countDocuments(), Property.countDocuments({ approvalStatus: 'approved' }),
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Property.aggregate([{ $group: { _id: '$location.city', count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    User.countDocuments({ role: { $in: VERIFY_ROLES }, verificationStatus: 'pending' }),
    Booking.countDocuments({ paymentStatus: 'refund_pending' }),
  ])
  res.json({ stats: { totalUsers: users + owners, totalStudents: users, totalOwners: owners, totalProperties: properties, pendingProperties: pending, totalBookings: bookings, activeProperties: active, pendingVerifications, pendingRefunds },
    bookingsByStatus: byStatus, propertiesByCity: byCity })
})
export const properties = wrap(async (req, res) => {
  const f = req.query.status ? { approvalStatus: req.query.status } : {}
  res.json({ properties: (await pop(Property.find(f).sort('-createdAt'))).map((p) => p.toJSON({ full: true })) })
})
const setApproval = (approvalStatus) => wrap(async (req, res) => {
  const p = await Property.findByIdAndUpdate(req.params.id, { approvalStatus, rejectionReason: approvalStatus === 'rejected' ? req.body.reason || '' : '' }, { new: true })
  if (!p) throw httpError(404, 'Property not found')
  res.json({ property: p })
})
export const approve = setApproval('approved')
export const reject = setApproval('rejected')
export const users = wrap(async (req, res) => {
  const f = {}
  if (req.query.role) f.role = { $in: String(req.query.role).split(',') }
  if (req.query.verification) f.verificationStatus = req.query.verification
  res.json({ users: await User.find(f).sort('-createdAt') })
})
// Document verification: admin reviews the uploaded ID and approves or rejects it
const reviewable = async (id) => {
  const u = await User.findById(id)
  if (!u) throw httpError(404, 'User not found')
  if (!VERIFY_ROLES.includes(u.role)) throw httpError(400, 'This account does not need verification')
  if (u.verificationStatus !== 'pending') throw httpError(400, 'This user has no document waiting for review')
  return u
}
export const verifyUser = wrap(async (req, res) => {
  const u = await reviewable(req.params.id)
  res.json({ user: await User.findByIdAndUpdate(u._id, { verificationStatus: 'verified', verificationNote: '', verifiedAt: new Date() }, { new: true }) })
})
export const rejectUser = wrap(async (req, res) => {
  const reason = String(req.body.reason || '').trim()
  if (!reason) throw httpError(400, 'Please give a reason so the student knows what to fix')
  const u = await reviewable(req.params.id)
  res.json({ user: await User.findByIdAndUpdate(u._id, { verificationStatus: 'rejected', verificationNote: reason.slice(0, 300), $unset: { verifiedAt: 1 } }, { new: true }) })
})
export const removeUser = wrap(async (req, res) => {
  const u = await User.findById(req.params.id)
  if (!u) throw httpError(404, 'User not found')
  if (u.role === 'admin') throw httpError(400, 'Admin accounts cannot be deleted here')
  const ids = (await Property.find({ owner: u._id }).select('_id')).map((p) => p._id)
  const chatIds = (await Conversation.find({ $or: [{ student: u._id }, { owner: u._id }] }).select('_id')).map((c) => c._id)
  await Promise.all([Property.deleteMany({ owner: u._id }), refundAndClean({ $or: [{ student: u._id }, { owner: u._id }, { property: { $in: ids } }] }),
    Review.deleteMany({ student: u._id }), Wishlist.deleteOne({ user: u._id }), IdDocument.deleteOne({ user: u._id }), Message.deleteMany({ conversation: { $in: chatIds } }), Conversation.deleteMany({ _id: { $in: chatIds } }), PartnerPost.deleteMany({ author: u._id }), u.deleteOne()])
  res.json({ message: 'User deleted' })
})
export const bookings = wrap(async (req, res) => res.json({ bookings: await Booking.find().sort('-createdAt').populate('property', 'title').populate('student', 'name').populate('owner', 'name') }))
export const reviews = wrap(async (req, res) => res.json({ reviews: await Review.find().sort('-createdAt').populate('property', 'title').populate('student', 'name') }))
export const removeReview = wrap(async (req, res) => {
  const r = await Review.findByIdAndDelete(req.params.id)
  if (!r) throw httpError(404, 'Review not found')
  await refreshRating(r.property)
  res.json({ message: 'Review deleted' })
})

// Refunds the gateway could not send automatically (or demo-mode payments): admin pays the student's UPI/bank and records the reference
const payoutOf = (u) => {
  const p = u?.payout
  return p?.method ? { method: p.method, upiId: p.upiId, accountHolder: p.accountHolder, bankName: p.bankName, ifsc: p.ifsc, accountNumber: p.accountNumber ? decrypt(p.accountNumber) : '' } : null
}
export const refunds = wrap(async (req, res) => {
  const status = ['refund_pending', 'refunded'].includes(req.query.status) ? req.query.status : 'refund_pending'
  const list = await Booking.find({ paymentStatus: status }).sort('-createdAt').populate('property', 'title').populate('owner', 'name')
    .populate({ path: 'student', select: 'name email phone +payout' })
  res.json({ autoRefund: gatewayLive(), refunds: list.map((b) => ({
    id: b._id, property: b.property?.title || 'Deleted property', owner: b.owner?.name, amount: b.amount, status: b.paymentStatus, bookingStatus: b.status,
    refundId: b.refundId, refundedAt: b.refundedAt, refundNote: b.refundNote, createdAt: b.createdAt,
    student: { name: b.student?.name || 'Deleted user', email: b.student?.email, phone: b.student?.phone }, payout: payoutOf(b.student),
  })) })
})
export const completeRefund = wrap(async (req, res) => {
  const ref = String(req.body.reference || '').trim().slice(0, 100)
  if (!ref) throw httpError(400, 'Enter the UPI / bank transaction reference')
  const b = await Booking.findById(req.params.id)
  if (!b) throw httpError(404, 'Booking not found')
  if (b.paymentStatus !== 'refund_pending') throw httpError(400, 'This refund is not waiting to be sent')
  Object.assign(b, { paymentStatus: 'refunded', refundId: ref, refundedAt: new Date(), refundNote: `Sent by admin (ref ${ref})` })
  await b.save(); res.json({ booking: b })
})
export const retryRefund = wrap(async (req, res) => {
  if (!gatewayLive()) throw httpError(400, 'Online refunds are not configured (Razorpay keys missing)')
  const b = await Booking.findById(req.params.id)
  if (!b) throw httpError(404, 'Booking not found')
  if (b.paymentStatus !== 'refund_pending') throw httpError(400, 'This refund is not waiting to be sent')
  b.paymentStatus = 'paid'; await startRefund(b); await b.save()
  res.json({ booking: b, refunded: b.paymentStatus === 'refunded' })
})

// Commission rate and refund policy (validated; changes are written to the audit ledger)
export const getSettings = wrap(async (req, res) => res.json({ settings: await Settings.current() }))
export const updateSettings = wrap(async (req, res) => {
  let clean
  try { clean = validateSettings({ commissionBps: req.body.commissionBps, refundPolicy: req.body.refundPolicy }) }
  catch (e) { throw e instanceof PolicyError ? httpError(400, e.message) : e }
  const before = await Settings.current(), settings = await Settings.change(clean, req.user._id)
  await record({ type: 'settings_change', status: 'success', amountPaise: 0, note: 'Commission / refund policy changed', meta: { by: String(req.user._id), before, after: settings } })
  res.json({ settings })
})
