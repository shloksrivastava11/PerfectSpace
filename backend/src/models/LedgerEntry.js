import mongoose from 'mongoose'
export const LEDGER_TYPES = ['payment', 'transfer', 'transfer_reversal', 'refund', 'owner_receivable', 'settings_change', 'adjustment']
// Financial audit trail. APPEND-ONLY: a change of state (e.g. refund initiated -> completed) is a NEW entry, never an edit.
// It lives in its own collection, so it survives when bookings, properties or users are deleted.
const schema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, index: true },
  student: { type: mongoose.Schema.Types.ObjectId, index: true },
  type: { type: String, enum: LEDGER_TYPES, required: true, index: true },
  status: { type: String, enum: ['pending', 'success', 'failed'], required: true },
  amountPaise: { type: Number, required: true, min: 0, validate: { validator: Number.isSafeInteger, message: 'amountPaise must be a whole number' } },
  ids: { orderId: String, paymentId: String, transferId: String, reversalId: String, refundId: String },
  demo: { type: Boolean, default: false }, // true = simulated demo payment, no real money
  note: String,
  meta: mongoose.Schema.Types.Mixed,
}, { timestamps: { createdAt: true, updatedAt: false } })
const locked = (next) => next(new Error('Ledger entries cannot be changed or deleted'))
schema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'findOneAndReplace', 'replaceOne', 'deleteOne', 'deleteMany', 'findOneAndDelete'], { document: false, query: true }, locked)
schema.pre('deleteOne', { document: true, query: false }, locked)
schema.pre('save', function (next) { this.isNew ? next() : locked(next) })
export default mongoose.model('LedgerEntry', schema)
