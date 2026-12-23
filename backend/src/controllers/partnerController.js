import PartnerPost from '../models/PartnerPost.js'
import Conversation from '../models/Conversation.js'
import { wrap, httpError } from '../middleware/error.js'
import { cleanPost, buildFilter, firstName, PartnerError } from '../services/partner-core.js'

const withAuthor = (q) => q.populate('author', 'name verificationStatus')
const view = (p, uid) => ({
  id: p._id, mine: String(p.author?._id) === String(uid),
  author: { name: firstName(p.author?.name), verified: p.author?.verificationStatus === 'verified' }, // first name only, never phone or email
  myGender: p.myGender, lookingFor: p.lookingFor, city: p.city, area: p.area, budget: p.budget, moveInDate: p.moveInDate, roomType: p.roomType,
  occupation: p.occupation, food: p.food, smoker: p.smoker, sleep: p.sleep, about: p.about, status: p.status, createdAt: p.createdAt, expiresAt: p.expiresAt,
})
const live = (id) => PartnerPost.findOne({ _id: id, status: 'active', expiresAt: { $gt: new Date() } })

export const list = wrap(async (req, res) => {
  const rows = await withAuthor(PartnerPost.find(buildFilter(req.query)).sort('-createdAt').limit(60))
  res.json({ posts: rows.map((p) => view(p, req.user._id)) })
})
export const mine = wrap(async (req, res) => {
  const rows = await withAuthor(PartnerPost.find({ author: req.user._id, expiresAt: { $gt: new Date() } }).sort('-createdAt'))
  res.json({ posts: rows.map((p) => view(p, req.user._id)) })
})
export const create = wrap(async (req, res) => {
  let data
  try { data = cleanPost(req.body) } catch (e) { throw e instanceof PartnerError ? httpError(400, e.message) : e }
  if (await live().where({ author: req.user._id })) throw httpError(409, 'You already have an active post. Close it before posting a new one.')
  const p = await PartnerPost.create({ ...data, author: req.user._id })
  res.status(201).json({ post: view(await withAuthor(PartnerPost.findById(p._id)), req.user._id) })
})
export const close = wrap(async (req, res) => {
  const p = await PartnerPost.findOneAndUpdate({ _id: req.params.id, author: req.user._id }, { status: 'closed' }, { new: true })
  if (!p) throw httpError(404, 'Post not found')
  res.json({ message: 'Post closed' })
})
export const remove = wrap(async (req, res) => {
  const p = await PartnerPost.findOneAndDelete({ _id: req.params.id, author: req.user._id })
  if (!p) throw httpError(404, 'Post not found')
  res.json({ message: 'Post deleted' })
})
// Student taps "Message" on someone's post: opens the private chat (one chat per pair of students)
export const chat = wrap(async (req, res) => {
  const p = await live(req.params.id)
  if (!p) throw httpError(404, 'This post is no longer available')
  if (String(p.author) === String(req.user._id)) throw httpError(400, 'This is your own post')
  const c = await Conversation.findOneAndUpdate({ student: req.user._id, owner: p.author, property: null },
    { $setOnInsert: { kind: 'partner', post: p._id, 'unread.student': 0, 'unread.owner': 0 } }, { upsert: true, new: true })
  res.status(201).json({ id: c._id })
})
// Admin moderation
export const adminList = wrap(async (req, res) => {
  const rows = await PartnerPost.find().sort('-createdAt').limit(200).populate('author', 'name email verificationStatus')
  res.json({ posts: rows.map((p) => ({ ...view(p, null), author: { name: p.author?.name, email: p.author?.email, verified: p.author?.verificationStatus === 'verified' } })) })
})
export const adminRemove = wrap(async (req, res) => {
  if (!(await PartnerPost.findByIdAndDelete(req.params.id))) throw httpError(404, 'Post not found')
  res.json({ message: 'Post removed' })
})
