import mongoose from 'mongoose'
const id = (ref, extra = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref, ...extra })
// One chat per student + owner + property. Always started by the student.
const schema = new mongoose.Schema({
  // kind 'property': student asks a PG owner about a property. kind 'partner': two students (student = who wrote first,
  // owner = the author of the room-partner post), no property.
  kind: { type: String, enum: ['property', 'partner'], default: 'property' },
  student: id('User', { required: true }), owner: id('User', { required: true }), property: id('Property'), post: id('PartnerPost'), // property can be deleted later
  lastMessage: { text: String, sender: id('User'), at: Date },
  unread: { student: { type: Number, default: 0 }, owner: { type: Number, default: 0 } }, // messages each side has not read yet
}, { timestamps: true })
schema.index({ student: 1, owner: 1, property: 1 }, { unique: true })
schema.index({ student: 1, updatedAt: -1 })
schema.index({ owner: 1, updatedAt: -1 })
export default mongoose.model('Conversation', schema)
