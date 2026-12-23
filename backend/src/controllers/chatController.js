import Conversation from '../models/Conversation.js'
import Message from '../models/Message.js'
import Property from '../models/Property.js'
import { wrap, httpError } from '../middleware/error.js'
import { emitToUser } from '../realtime.js'
import { cleanText, sideOf, otherSide, ChatError } from '../services/chat-core.js'

const PAGE = 30
const populated = (q) => q.populate('post', 'city area').populate('property', 'title images').populate('student', 'name profileImage').populate('owner', 'name profileImage')
const view = (c, side, userId) => {
  const other = side === 'student' ? c.owner : c.student
  return {
    id: c._id, kind: c.kind || 'property', updatedAt: c.updatedAt, unread: c.unread?.[side] || 0,
    label: c.kind === 'partner' ? `Room partner${c.post ? ' · ' + [c.post.area, c.post.city].filter(Boolean).join(', ') : ''}` : c.property?.title || 'Deleted property',
    property: c.property ? { id: c.property._id, title: c.property.title, image: c.property.images?.[0] } : null, // null = property was deleted
    other: { name: other?.name || 'Deleted user', profileImage: other?.profileImage || '' },
    lastMessage: c.lastMessage?.at ? { text: c.lastMessage.text, mine: String(c.lastMessage.sender) === String(userId), at: c.lastMessage.at } : null,
  }
}
const msgView = (m) => ({ id: String(m._id), sender: String(m.sender), text: m.text, createdAt: m.createdAt })
// Loads a conversation for the logged-in user. Strangers get "not found", so the existence of a chat is not revealed.
const mine = async (req) => {
  const c = await Conversation.findById(req.params.id), side = c && sideOf(c, req.user._id)
  if (!side) throw httpError(404, 'Conversation not found')
  return { c, side }
}

// Student opens (or re-opens) the chat for a property
export const start = wrap(async (req, res) => {
  const p = await Property.findOne({ _id: req.body.propertyId, approvalStatus: 'approved' })
  if (!p) throw httpError(404, 'Property not found')
  const c = await Conversation.findOneAndUpdate({ student: req.user._id, owner: p.owner, property: p._id }, { $setOnInsert: { 'unread.student': 0, 'unread.owner': 0 } }, { upsert: true, new: true })
  res.status(201).json({ id: c._id })
})

export const list = wrap(async (req, res) => {
  const uid = req.user._id
  // a student can be on either side (own property chats, or a partner chat on their post); the other side only sees chats where something was written
  const rows = await populated(Conversation.find({ $or: [{ student: uid }, { owner: uid, 'lastMessage.at': { $exists: true } }] }).sort('-updatedAt').limit(100))
  res.json({ conversations: rows.map((c) => view(c, sideOf({ student: c.student?._id ?? c.student, owner: c.owner?._id ?? c.owner }, uid), uid)) })
})

export const messages = wrap(async (req, res) => {
  const { c, side } = await mine(req)
  const before = req.query.before ? new Date(req.query.before) : null
  const rows = await Message.find({ conversation: c._id, ...(before && !isNaN(before) && { createdAt: { $lt: before } }) }).sort('-createdAt').limit(PAGE)
  const full = await populated(Conversation.findById(c._id))
  res.json({ conversation: view(full, side, req.user._id), messages: rows.reverse().map(msgView), hasMore: rows.length === PAGE })
})

export const send = wrap(async (req, res) => {
  const { c, side } = await mine(req)
  let text
  try { text = cleanText(req.body.text) } catch (e) { throw e instanceof ChatError ? httpError(400, e.message) : e }
  const m = await Message.create({ conversation: c._id, sender: req.user._id, text })
  await Conversation.updateOne({ _id: c._id }, { $set: { lastMessage: { text: text.slice(0, 120), sender: req.user._id, at: m.createdAt } }, $inc: { [`unread.${otherSide(side)}`]: 1 } })
  const payload = { conversationId: String(c._id), message: msgView(m) }
  emitToUser(c.student, 'chat:message', payload); emitToUser(c.owner, 'chat:message', payload) // both people (and all their open tabs)
  res.status(201).json({ message: msgView(m) })
})

export const read = wrap(async (req, res) => {
  const { c, side } = await mine(req)
  await Conversation.updateOne({ _id: c._id }, { $set: { [`unread.${side}`]: 0 } }, { timestamps: false }) // reading must not re-order the list
  emitToUser(req.user._id, 'chat:read', { conversationId: String(c._id) })
  res.json({ ok: true })
})

export const unread = wrap(async (req, res) => {
  const uid = req.user._id
  const rows = await Conversation.find({ $or: [{ student: uid, 'unread.student': { $gt: 0 } }, { owner: uid, 'unread.owner': { $gt: 0 } }] }).select('student owner unread')
  res.json({ count: rows.reduce((n, c) => n + (c.unread?.[sideOf(c, uid)] || 0), 0) })
})
