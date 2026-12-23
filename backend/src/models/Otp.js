import mongoose from 'mongoose'
// One row per email + purpose ('register' or 'reset'). Holds only a hash of the OTP.
const schema = new mongoose.Schema({
  email: { type: String, required: true },
  purpose: { type: String, enum: ['register', 'reset'], required: true },
  codeHash: String, // null once used
  expiresAt: Date,
  attempts: { type: Number, default: 0 },
  lastSentAt: Date, windowStart: Date, sentCount: { type: Number, default: 0 }, // used for the resend limits
  purgeAt: Date, // MongoDB deletes the row after this time
})
schema.index({ email: 1, purpose: 1 }, { unique: true })
schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 })
export default mongoose.model('Otp', schema)
