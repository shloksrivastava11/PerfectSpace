import mongoose from 'mongoose'
// Verification documents are stored privately in the database (not in /uploads, which is public).
// They are only returned through GET /api/verification/:userId/document to the owner of the document or an admin.
export default mongoose.model('IdDocument', new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  data: { type: Buffer, required: true },
  contentType: { type: String, required: true },
}, { timestamps: true }))
