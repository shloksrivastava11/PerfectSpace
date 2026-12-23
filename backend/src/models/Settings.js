import mongoose from 'mongoose'
import { DEFAULT_COMMISSION_BPS, DEFAULT_POLICY } from '../services/policy.js'
// One document that holds the commission rate and the refund policy. Edited by the admin (validated in services/policy.js).
const schema = new mongoose.Schema({
  key: { type: String, default: 'platform', unique: true },
  commissionBps: { type: Number, default: DEFAULT_COMMISSION_BPS }, // 1000 = 10%
  refundPolicy: {
    tiers: [{ minHours: Number, percent: Number, _id: false }],
    ownerRejectPercent: Number, ownerCancelPercent: Number, allowAfterCheckIn: Boolean, checkInHourIST: Number,
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true })
const plain = (d) => ({ commissionBps: d.commissionBps, refundPolicy: JSON.parse(JSON.stringify(d.refundPolicy)), updatedAt: d.updatedAt })
// Current settings as a plain object. Creates the defaults the first time.
schema.statics.current = async function () {
  let s = await this.findOne({ key: 'platform' })
  if (!s) {
    try { s = await this.create({ key: 'platform', commissionBps: DEFAULT_COMMISSION_BPS, refundPolicy: DEFAULT_POLICY }) }
    catch (e) { if (e.code !== 11000) throw e; s = await this.findOne({ key: 'platform' }) } // another request created it first
  }
  return plain(s)
}
schema.statics.change = async function ({ commissionBps, refundPolicy }, adminId) {
  await this.current()
  return plain(await this.findOneAndUpdate({ key: 'platform' }, { commissionBps, refundPolicy, updatedBy: adminId }, { new: true }))
}
export default mongoose.model('Settings', schema)
