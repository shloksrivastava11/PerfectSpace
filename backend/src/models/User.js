import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
// Roles that must upload an ID document and be verified by an admin (students before booking, owners before listing).
export const VERIFY_ROLES = ['student', 'owner']
export const ID_TYPES = ['College ID', 'Aadhaar', 'Driving Licence', 'Voter ID', 'Passport']
// Refund destination chosen by the student. Never returned by the API as-is (select: false); the account number is stored encrypted.
const payoutSchema = new mongoose.Schema({
  method: { type: String, enum: ['upi', 'bank'], required: true },
  upiId: String, accountHolder: String, bankName: String, ifsc: String, accountNumber: String,
}, { _id: false })
const schema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required'], trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['student', 'owner', 'admin'], default: 'student' },
  profileImage: { type: String, default: '' },
  // ID verification (the document itself lives in the IdDocument collection, never in this JSON)
  verificationStatus: { type: String, enum: ['unsubmitted', 'pending', 'verified', 'rejected'], default: 'unsubmitted' },
  idDocType: { type: String, default: '' },
  verificationNote: { type: String, default: '' },
  verifiedAt: Date,
  // Razorpay Route linked account (owners). KYC documents and bank details go straight to Razorpay and are NOT stored here.
  razorpayAccountId: { type: String, unique: true, sparse: true },
  razorpayAccountStatus: { type: String, enum: ['none', 'created', 'requested', 'needs_clarification', 'under_review', 'activated', 'suspended', 'rejected'], default: 'none' },
  kycStatus: { type: String, enum: ['not_started', 'submitted', 'needs_clarification', 'verified', 'rejected'], default: 'not_started' },
  routeEnabled: { type: Boolean, default: false }, // true only while the account is activated AND not blocked
  routeBlocked: { type: Boolean, default: false }, // admin switched payouts off for this owner
  routeUpdatedAt: Date,
  passwordChangedAt: Date, // set when the password is reset with an OTP; older login tokens stop working
  payout: { type: payoutSchema, select: false },
  payoutMethod: { type: String, enum: ['', 'upi', 'bank'], default: '' }, // only says whether details exist, safe to show
}, { timestamps: { createdAt: true, updatedAt: false } })
schema.pre('save', async function (next) {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12)
  next()
})
schema.methods.matchPassword = function (plain) { return bcrypt.compare(plain, this.password) }
schema.set('toJSON', { transform: (d, r) => {
  const required = VERIFY_ROLES.includes(r.role)
  return { id: r._id, name: r.name, email: r.email, phone: r.phone, role: r.role, profileImage: r.profileImage, createdAt: r.createdAt, payoutMethod: r.payoutMethod || '',
    verification: { required, status: required ? r.verificationStatus : 'verified', docType: r.idDocType, note: r.verificationNote },
    ...(r.role === 'owner' && { route: { accountId: r.razorpayAccountId || '', status: r.razorpayAccountStatus, kycStatus: r.kycStatus, enabled: !!r.routeEnabled, blocked: !!r.routeBlocked } }) }
} })
export default mongoose.model('User', schema)
