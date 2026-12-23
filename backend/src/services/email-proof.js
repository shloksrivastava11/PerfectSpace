import crypto from 'crypto'
// After the OTP is accepted in sign-up step 1, the server hands out a short-lived signed "this email is verified" token.
// The final sign-up call must present it. It is useless as a login token (different format and signing).
const TTL_MS = 30 * 60 * 1000
const secret = () => process.env.OTP_SECRET || process.env.JWT_SECRET
const sig = (data) => crypto.createHmac('sha256', secret()).update('register-email:' + data).digest('base64url')

export const signProof = (email, now = Date.now()) => {
  const data = Buffer.from(JSON.stringify({ e: email, x: now + TTL_MS })).toString('base64url')
  return `${data}.${sig(data)}`
}
// -> 'ok' | 'invalid' | 'expired' | 'mismatch'
export function checkProof(token, email, now = Date.now()) {
  const [data, s] = String(token || '').split('.')
  if (!data || !s) return 'invalid'
  const a = Buffer.from(s), b = Buffer.from(sig(data))
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return 'invalid'
  let p; try { p = JSON.parse(Buffer.from(data, 'base64url').toString()) } catch { return 'invalid' }
  if (!(p.x >= now)) return 'expired'
  return p.e === email ? 'ok' : 'mismatch'
}
