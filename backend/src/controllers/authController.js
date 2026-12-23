import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { wrap, httpError } from '../middleware/error.js'
import { sendOtp, consumeOtp } from '../services/otp.js'
import { disconnectUser } from '../realtime.js'
import { signProof, checkProof } from '../services/email-proof.js'
const normEmail = (e) => String(e || '').trim().toLowerCase()
const checkEmail = (e) => { if (!/^\S+@\S+\.\S+$/.test(e)) throw httpError(400, 'Enter a valid email'); return e }
const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' })
// Step 1 of sign-up: email an OTP to the address (only if it is not registered yet)
export const registerOtp = wrap(async (req, res) => {
  const email = checkEmail(normEmail(req.body.email))
  if (await User.findOne({ email })) throw httpError(409, 'Email is already registered')
  await sendOtp(email, 'register')
  res.json({ message: 'OTP sent. Check your email (and the spam folder).' })
})
// Step 1b of sign-up: the OTP is checked right away; the answer is a short-lived proof that this email is verified
export const verifyEmail = wrap(async (req, res) => {
  const email = checkEmail(normEmail(req.body.email))
  if (await User.findOne({ email })) throw httpError(409, 'Email is already registered')
  await consumeOtp(email, 'register', req.body.otp)
  res.json({ emailToken: signProof(email) })
})
export const register = wrap(async (req, res) => {
  const { name, phone, password, emailToken, role = 'student' } = req.body
  const email = normEmail(req.body.email)
  if (!['student', 'owner'].includes(role)) throw httpError(400, 'Role must be student or owner') // admins are never self-registered
  if (!/^\S+@\S+\.\S+$/.test(email)) throw httpError(400, 'Enter a valid email')
  if (!/^[0-9]{10}$/.test(phone)) throw httpError(400, 'Phone must be 10 digits')
  if (!password || password.length < 6) throw httpError(400, 'Password must be at least 6 characters')
  if (await User.findOne({ email })) throw httpError(409, 'Email is already registered')
  const proof = checkProof(emailToken, email) // the email must have been verified with an OTP first (step 1)
  if (proof !== 'ok') throw httpError(400, proof === 'expired' ? 'Your email verification expired. Please verify your email again.' : 'Please verify your email again.')
  const user = await User.create({ name, email, phone, password, role })
  res.status(201).json({ token: sign(user), user })
})
export const login = wrap(async (req, res) => {
  const { email, password } = req.body
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password')
  if (!user || !(await user.matchPassword(password))) throw httpError(401, 'Incorrect email or password')
  res.json({ token: sign(user), user })
})
// Forgot password, step 1. Always answers the same way, so nobody can find out which emails are registered.
export const forgotPassword = wrap(async (req, res) => {
  const email = checkEmail(normEmail(req.body.email))
  await sendOtp(email, 'reset', { deliver: !!(await User.findOne({ email })) })
  res.json({ message: 'If this email is registered, an OTP has been sent to it.' })
})
// Step 2: OTP + new password. Logs out every older session of that account.
export const resetPassword = wrap(async (req, res) => {
  const email = checkEmail(normEmail(req.body.email)), { otp, password } = req.body
  if (!password || password.length < 6) throw httpError(400, 'Password must be at least 6 characters')
  const user = await User.findOne({ email }).select('+password')
  await consumeOtp(email, 'reset', otp)
  if (!user) throw httpError(400, 'This OTP has expired or was not requested. Please ask for a new one.')
  user.password = password; user.passwordChangedAt = new Date()
  await user.save()
  disconnectUser(user._id) // close its live chat connections too
  res.json({ message: 'Password updated. Please log in with your new password.' })
})
export const updateMe = wrap(async (req, res) => {
  const { name, phone, password, profileImage } = req.body
  const u = await User.findById(req.user._id).select('+password')
  if (phone !== undefined && !/^[0-9]{10}$/.test(phone)) throw httpError(400, 'Phone must be 10 digits')
  if (password && password.length < 6) throw httpError(400, 'Password must be at least 6 characters')
  if (name) u.name = name
  if (phone) u.phone = phone
  if (profileImage !== undefined) u.profileImage = profileImage
  if (password) u.password = password
  await u.save()
  res.json({ user: u })
})
export const me = (req, res) => res.json({ user: req.user })
