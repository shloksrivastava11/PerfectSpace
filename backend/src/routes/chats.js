import { Router } from 'express'
import * as c from '../controllers/chatController.js'
import { protect, restrictTo } from '../middleware/auth.js'
import { required } from '../middleware/error.js'
import { perUser } from '../middleware/limits.js'
const sendLimit = perUser(30, 60 * 1000, 'You are sending messages too fast. Please wait a minute.')
const startLimit = perUser(20, 60 * 60 * 1000, 'You have started too many chats. Please try again later.')
const r = Router()
r.use(protect, restrictTo('student', 'owner')) // admins are not part of private chats
r.get('/unread', c.unread)
r.get('/', c.list)
r.post('/', restrictTo('student'), startLimit, required('propertyId'), c.start)
r.get('/:id/messages', c.messages)
r.post('/:id/messages', sendLimit, required('text'), c.send)
r.put('/:id/read', c.read)
export default r
