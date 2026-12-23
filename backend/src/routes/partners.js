import { Router } from 'express'
import * as c from '../controllers/partnerController.js'
import { protect, restrictTo, requireVerifiedFor } from '../middleware/auth.js'
import { perUser } from '../middleware/limits.js'
const r = Router()
r.use(protect, restrictTo('student')) // room partners is for students only
r.get('/', c.list)
r.get('/mine', c.mine)
r.post('/', requireVerifiedFor('posting a room-partner request'), perUser(5, 24 * 3600 * 1000, 'You can post at most 5 times a day.'), c.create)
r.put('/:id/close', c.close)
r.delete('/:id', c.remove)
r.post('/:id/chat', requireVerifiedFor('messaging other students'), perUser(20, 3600 * 1000, 'You have started too many chats. Please try again later.'), c.chat)
export default r
