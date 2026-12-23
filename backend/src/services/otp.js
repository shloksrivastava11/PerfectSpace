import Otp from '../models/Otp.js'
import { sendMail } from './mailer.js'
import { httpError } from '../middleware/error.js'
import { OTP_TTL_MS, HOUR_MS, MAX_TRIES, newCode, hashCode, planSend, emailText } from './otp-core.js'

// Creates a new OTP and emails it. deliver=false only does the bookkeeping (used so that "forgot password"
// answers the same way for emails that are not registered).
export async function sendOtp(email, purpose, { deliver = true } = {}) {
  const now = Date.now(), rec = await Otp.findOne({ email, purpose })
  const plan = planSend(rec && { lastSentAt: +rec.lastSentAt, windowStart: +rec.windowStart, sentCount: rec.sentCount }, now)
  if (!plan.ok) throw httpError(429, plan.message)
  const code = newCode()
  await Otp.findOneAndUpdate({ email, purpose }, {
    codeHash: hashCode(purpose, email, code), expiresAt: new Date(now + OTP_TTL_MS), attempts: 0,
    lastSentAt: new Date(now), windowStart: new Date(plan.windowStart), sentCount: plan.sentCount, purgeAt: new Date(plan.windowStart + HOUR_MS + OTP_TTL_MS),
  }, { upsert: true })
  if (!deliver) return
  try { await sendMail({ to: email, ...emailText(purpose, code) }) }
  catch (e) { console.error('OTP email failed:', e.message); throw httpError(502, 'Could not send the email. Please try again in a minute.') }
}

// Checks the OTP and uses it up in ONE atomic step, so the same OTP can never work twice.
export async function consumeOtp(email, purpose, code) {
  const now = new Date()
  const hit = await Otp.findOneAndUpdate(
    { email, purpose, codeHash: hashCode(purpose, email, String(code || '')), expiresAt: { $gt: now }, attempts: { $lt: MAX_TRIES } },
    { $set: { codeHash: null, expiresAt: new Date(0) } })
  if (hit) return
  const rec = await Otp.findOneAndUpdate({ email, purpose, codeHash: { $ne: null }, expiresAt: { $gt: now } }, { $inc: { attempts: 1 } }, { new: true })
  throw httpError(400, !rec ? 'This OTP has expired or was not requested. Please ask for a new one.' : rec.attempts >= MAX_TRIES ? 'Too many wrong attempts. Please ask for a new OTP.' : 'Wrong OTP. Please check and try again.')
}
