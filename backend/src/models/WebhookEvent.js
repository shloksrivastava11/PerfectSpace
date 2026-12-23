import mongoose from 'mongoose'
// One row per Razorpay webhook event id, so a retried or duplicated event is never processed twice.
const schema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  event: String,
  status: { type: String, enum: ['processing', 'processed', 'failed', 'ignored'], default: 'processing' },
  error: String,
  processedAt: Date,
}, { timestamps: { createdAt: true, updatedAt: false } })
// -> { fresh: true, doc } the first time an event id is seen, { fresh: false, doc } for a duplicate
schema.statics.claim = async function (eventId, event) {
  try { return { fresh: true, doc: await this.create({ eventId, event }) } }
  catch (e) { if (e.code === 11000) return { fresh: false, doc: await this.findOne({ eventId }) }; throw e }
}
export default mongoose.model('WebhookEvent', schema)
