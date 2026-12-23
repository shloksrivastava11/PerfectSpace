import mongoose from 'mongoose'
import { GENDERS, LOOKING_FOR, ROOM_TYPES, OCCUPATIONS, FOOD, SLEEP } from '../services/partner-core.js'
// "I am looking for a room partner" post by a student. No phone/email is stored: people talk through the chat.
const schema = new mongoose.Schema({
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  myGender: { type: String, enum: GENDERS, required: true },
  lookingFor: { type: String, enum: LOOKING_FOR, default: 'any' },
  city: { type: String, required: true }, area: { type: String, default: '' },
  budget: { type: Number, required: true }, // rupees per month the student can pay
  moveInDate: { type: Date, required: true },
  roomType: { type: String, enum: ROOM_TYPES, default: 'any' },
  occupation: { type: String, enum: OCCUPATIONS, required: true },
  food: { type: String, enum: FOOD, default: 'any' },
  smoker: { type: Boolean, default: false },
  sleep: { type: String, enum: SLEEP, default: 'flexible' },
  about: { type: String, default: '', maxlength: 500 },
  status: { type: String, enum: ['active', 'closed'], default: 'active' },
  expiresAt: { type: Date, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } })
schema.index({ status: 1, expiresAt: 1 })
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }) // MongoDB deletes the post when it expires
export default mongoose.model('PartnerPost', schema)
