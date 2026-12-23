// Room-partner post rules as pure functions (easy to test).
export class PartnerError extends Error {}
export const GENDERS = ['male', 'female', 'other']
export const LOOKING_FOR = ['any', 'male', 'female']
export const ROOM_TYPES = ['any', 'Single Sharing', 'Double Sharing', 'Triple Sharing']
export const OCCUPATIONS = ['student', 'working']
export const FOOD = ['veg', 'nonveg', 'any']
export const SLEEP = ['early', 'late', 'flexible']
export const POST_DAYS = 45 // a post disappears after this many days

const pick = (v, list, name) => { if (!list.includes(v)) throw new PartnerError(`Choose a valid ${name}`); return v }
const text = (v, name, min, max) => {
  const t = String(v ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()
  if (t.length < min) throw new PartnerError(`${name} is required`)
  if (t.length > max) throw new PartnerError(`${name} is too long (max ${max} characters)`)
  return t
}
// Phone numbers, emails and links are not allowed in a public post: people should talk through the chat.
export const hasContactInfo = (s) => /(?:\d[\s\-().]*){10,}/.test(s) || /\S+@\S+/.test(s) || /https?:\/\/|www\./i.test(s)
export const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'Student'
export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function cleanPost(b, now = new Date()) {
  const budget = Number(b.budget)
  if (!Number.isInteger(budget) || budget < 1000 || budget > 100000) throw new PartnerError('Budget must be a whole number from 1000 to 100000 per month')
  const moveInDate = new Date(b.moveInDate)
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  if (isNaN(moveInDate) || moveInDate < today || moveInDate > new Date(today.getTime() + 365 * 86400000)) throw new PartnerError('Choose a move-in date from today up to one year ahead')
  const about = text(b.about, 'About', 0, 500)
  if (hasContactInfo(about)) throw new PartnerError('Please do not put phone numbers, emails or links in your post. Use the chat instead.')
  return {
    myGender: pick(b.myGender, GENDERS, 'gender'), lookingFor: pick(b.lookingFor || 'any', LOOKING_FOR, 'partner preference'),
    city: text(b.city, 'City', 2, 60), area: text(b.area, 'Area', 0, 80), budget, moveInDate,
    roomType: pick(b.roomType || 'any', ROOM_TYPES, 'room type'), occupation: pick(b.occupation, OCCUPATIONS, 'occupation'),
    food: pick(b.food || 'any', FOOD, 'food preference'), smoker: b.smoker === true, sleep: pick(b.sleep || 'flexible', SLEEP, 'sleep schedule'), about,
    expiresAt: new Date(now.getTime() + POST_DAYS * 86400000),
  }
}

// Search filters from the query string. Unknown or invalid values are ignored.
export function buildFilter(q, now = new Date()) {
  const f = { status: 'active', expiresAt: { $gt: now } }
  const words = String(q.where || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean).slice(0, 6)
  if (words.length) f.$and = words.map((w) => { const re = new RegExp(escapeRe(w), 'i'); return { $or: [{ city: re }, { area: re }] } }) // every word must match city or area
  if (GENDERS.includes(q.gender)) f.myGender = q.gender // the partner's own gender
  if (OCCUPATIONS.includes(q.occupation)) f.occupation = q.occupation
  if (['veg', 'nonveg'].includes(q.food)) f.food = { $in: [q.food, 'any'] }
  if (q.smoker === 'no') f.smoker = false
  if (ROOM_TYPES.includes(q.roomType) && q.roomType !== 'any') f.roomType = { $in: [q.roomType, 'any'] }
  const lo = parseInt(q.minBudget, 10), hi = parseInt(q.maxBudget, 10)
  if (lo > 0 || hi > 0) f.budget = { ...(lo > 0 && { $gte: lo }), ...(hi > 0 && { $lte: hi }) }
  return f
}
