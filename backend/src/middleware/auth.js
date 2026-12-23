import jwt from 'jsonwebtoken'
import User, { VERIFY_ROLES } from '../models/User.js'
import { wrap, httpError } from './error.js'
export const userFromToken = async (token) => {
  try {
    const d = jwt.verify(String(token), process.env.JWT_SECRET), u = await User.findById(d.id)
    if (u?.passwordChangedAt && d.iat < Math.floor(u.passwordChangedAt.getTime() / 1000)) return null // token is older than the last password reset
    return u
  } catch { return null }
}
const getUser = async (req) => {
  const h = req.headers.authorization
  return h?.startsWith('Bearer ') ? userFromToken(h.slice(7)) : null
}
export const protect = wrap(async (req, res, next) => {
  const u = await getUser(req)
  if (!u) throw httpError(401, 'Please log in to continue')
  req.user = u; next()
})
export const optionalAuth = wrap(async (req, res, next) => { req.user = await getUser(req); next() })
export const restrictTo = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : next(httpError(403, 'You do not have permission to do this'))
// Students must be verified before booking/paying; owners before listing. `what` can reword the message.
export const requireVerifiedFor = (what) => (req, res, next) => {
  const v = req.user.verificationStatus
  if (!VERIFY_ROLES.includes(req.user.role) || v === 'verified') return next()
  const action = what || (req.user.role === 'owner' ? 'listing a property' : 'booking')
  const msg = {
    unsubmitted: `Please upload your ID document (Dashboard → ID verification) before ${action}.`,
    pending: `Your ID document is under review. You can continue with ${action} once the admin verifies it.`,
    rejected: `Your ID document was rejected${req.user.verificationNote ? ': ' + req.user.verificationNote : ''}. Please upload a new one.`,
  }[v]
  next(httpError(403, msg))
}
export const requireVerified = requireVerifiedFor()
