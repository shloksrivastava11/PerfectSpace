// OTP rules as pure functions (no database, no email), so they are easy to test.
import crypto from 'crypto'
export const OTP_TTL_MS = 10 * 60 * 1000 // an OTP works for 10 minutes
export const COOLDOWN_MS = 60 * 1000 // at least 60 seconds between two OTP emails
export const HOUR_MS = 60 * 60 * 1000
export const MAX_SENDS = 5 // OTP emails per address per hour
export const MAX_TRIES = 5 // wrong guesses before an OTP is locked

export const newCode = () => String(crypto.randomInt(0, 1000000)).padStart(6, '0')
// Only a keyed hash is stored, never the OTP itself. The hash is tied to the purpose and the email address.
export const hashCode = (purpose, email, code) =>
  crypto.createHmac('sha256', process.env.OTP_SECRET || process.env.JWT_SECRET).update(`${purpose}:${email}:${code}`).digest('hex')

// rec = { lastSentAt, windowStart, sentCount } (milliseconds) or nothing. Decides whether a new OTP may be sent now.
export function planSend(rec, now = Date.now()) {
  if (Number.isFinite(rec?.lastSentAt) && now - rec.lastSentAt < COOLDOWN_MS)
    return { ok: false, message: `Please wait ${Math.ceil((COOLDOWN_MS - (now - rec.lastSentAt)) / 1000)} seconds before asking for a new OTP` }
  const fresh = !Number.isFinite(rec?.windowStart) || now - rec.windowStart >= HOUR_MS
  const windowStart = fresh ? now : rec.windowStart, sentCount = fresh ? 0 : rec.sentCount || 0
  if (sentCount >= MAX_SENDS) return { ok: false, message: `Too many OTP requests. Please try again in ${Math.ceil((HOUR_MS - (now - windowStart)) / 60000)} minutes` }
  return { ok: true, windowStart, sentCount: sentCount + 1 }
}

export const emailText = (purpose, code) => purpose === 'reset'
  ? { subject: 'Reset your PerfectSpace password', text: `Your PerfectSpace password reset code is ${code}.\nIt is valid for 10 minutes. If you did not ask for this, ignore this email and your password stays the same.\nNever share this code with anyone.` }
  : { subject: 'Your PerfectSpace verification code', text: `Your PerfectSpace verification code is ${code}.\nIt is valid for 10 minutes. If you did not try to create an account, ignore this email.\nNever share this code with anyone.` }
