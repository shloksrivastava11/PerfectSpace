import mongoose from 'mongoose'
import { normalizeAmounts } from '../services/money.js'
const ref = (m) => ({ type: mongoose.Schema.Types.ObjectId, ref: m, required: true, index: true })
const paise = () => ({ type: Number, min: 0, validate: { validator: Number.isSafeInteger, message: 'must be a whole number of paise' } })
export const CANCEL_REASONS = ['changed_mind', 'found_another_pg', 'location_issue', 'owner_not_responding', 'other', 'owner_rejected', 'owner_cancelled']
// Customer-facing refund progress (Flipkart style). 'none' = no refund involved.
export const REFUND_STATUSES = ['none', 'requested', 'confirmed', 'approved', 'processing', 'initiated', 'completed', 'failed']
const schema = new mongoose.Schema({
  student: ref('User'), owner: ref('User'), property: ref('Property'),
  type: { type: String, enum: ['request', 'visit', 'online'], default: 'request' }, // request = free booking request, visit = scheduled visit, online = paid booking
  visitDate: Date, moveInDate: Date, message: { type: String, maxlength: 500, default: '' },
  // Money. amountPaise is the exact amount (source of truth); amount (rupees) is kept in sync for older screens.
  amount: { type: Number, default: 0 },
  amountPaise: paise(),
  // Snapshot taken when the customer pays, so later changes to the commission/policy never alter this booking.
  commissionBps: Number, commissionPaise: paise(), ownerSharePaise: paise(),
  refundPolicy: mongoose.Schema.Types.Mixed,
  // Old status field, still used by existing screens (none | paid | refund_pending | refunded).
  paymentStatus: { type: String, enum: ['none', 'paid', 'refund_pending', 'refunded'], default: 'none' },
  orderId: String,
  paymentId: { type: String, unique: true, sparse: true },
  // Razorpay Route: money moved to the owner's linked account, and any reversals of it.
  transfer: { id: String, status: { type: String, enum: ['none', 'created', 'processed', 'failed'], default: 'none' }, amountPaise: paise(), createdAt: Date, processedAt: Date, error: String },
  reversals: [{ id: String, amountPaise: paise(), status: { type: String, enum: ['pending', 'processed', 'failed'] }, error: String, at: Date, _id: false }],
  cancellation: { reason: { type: String, enum: [...CANCEL_REASONS, ''], default: '' }, note: { type: String, maxlength: 300 }, by: { type: String, enum: ['', 'student', 'owner_reject', 'owner_cancel'], default: '' }, requestedAt: Date, percent: Number, chargesPaise: paise(), rule: String },
  refund: { status: { type: String, enum: REFUND_STATUSES, default: 'none' }, amountPaise: paise(), id: String, idempotencyKey: String, initiatedAt: Date, completedAt: Date, failureReason: String },
  // Older refund fields (before Route), still read by existing screens.
  refundId: String, refundedAt: Date, refundNote: String,
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending' },
  timeline: [{ status: String, at: Date, _id: false }], // when each status was reached (shown in the student's progress tracker)
}, { timestamps: { createdAt: true, updatedAt: false } })
schema.index({ orderId: 1 }, { sparse: true })
schema.index({ 'transfer.id': 1 }, { sparse: true })
schema.index({ 'refund.id': 1 }, { sparse: true })
schema.pre('validate', function (next) {
  try { Object.assign(this, normalizeAmounts({ amount: this.amount, amountPaise: this.amountPaise })); next() } catch (e) { next(e) }
})
// Exact amount in paise, also for old bookings saved before amountPaise existed.
schema.methods.paise = function () { return this.amountPaise ?? Math.round((this.amount || 0) * 100) }
export default mongoose.model('Booking', schema)
