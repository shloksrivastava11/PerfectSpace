import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { register, registerOtp, verifyEmail, forgotPassword, resetPassword, login, me, updateMe } from '../controllers/authController.js'
import { protect } from '../middleware/auth.js'
import { required } from '../middleware/error.js'
const r = Router()
const otpLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 15, message: { message: 'Too many attempts. Please try again later.' } })
r.post('/register-otp', otpLimit, required('email'), registerOtp)
r.post('/verify-email', otpLimit, required('email', 'otp'), verifyEmail)
r.post('/register', otpLimit, required('name', 'email', 'phone', 'password', 'emailToken'), register)
r.post('/forgot-password', otpLimit, required('email'), forgotPassword)
r.post('/reset-password', otpLimit, required('email', 'otp', 'password'), resetPassword)
r.post('/login', required('email', 'password'), login)
r.get('/me', protect, me)
r.put('/me', protect, updateMe)
export default r
