import crypto from 'crypto'
// AES-256-GCM so bank account numbers are not stored in plain text. Set PAYOUT_SECRET in .env (falls back to JWT_SECRET).
// Changing the secret later makes old saved account numbers unreadable (students would have to add them again).
const key = () => crypto.createHash('sha256').update(process.env.PAYOUT_SECRET || process.env.JWT_SECRET).digest()
export const encrypt = (text) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key(), iv)
  const body = Buffer.concat([c.update(String(text), 'utf8'), c.final()])
  return [iv, c.getAuthTag(), body].map((b) => b.toString('base64')).join('.')
}
export const decrypt = (s) => {
  try {
    const [iv, tag, body] = String(s).split('.').map((x) => Buffer.from(x, 'base64'))
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv); d.setAuthTag(tag)
    return Buffer.concat([d.update(body), d.final()]).toString('utf8')
  } catch { return '' }
}
