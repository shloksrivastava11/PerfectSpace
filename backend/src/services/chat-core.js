// Chat rules as pure functions (easy to test).
export class ChatError extends Error {}
export const MAX_LEN = 1000
export function cleanText(raw) {
  if (typeof raw !== 'string') throw new ChatError('Message must be text')
  const t = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n').trim()
  if (!t) throw new ChatError('Type a message first')
  if (t.length > MAX_LEN) throw new ChatError(`Message is too long (max ${MAX_LEN} characters)`)
  return t
}
// Which side of the conversation a user is on (null = not part of it). conv.student / conv.owner must NOT be populated.
export const sideOf = (conv, userId) => String(conv.student) === String(userId) ? 'student' : String(conv.owner) === String(userId) ? 'owner' : null
export const otherSide = (side) => (side === 'student' ? 'owner' : 'student')
