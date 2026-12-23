import { Router } from 'express'
import * as c from '../controllers/adminController.js'
import * as pc from '../controllers/partnerController.js'
import { protect, restrictTo } from '../middleware/auth.js'
const r = Router()
r.use(protect, restrictTo('admin'))
r.get('/dashboard', c.dashboard)
r.get('/properties', c.properties)
r.put('/properties/:id/approve', c.approve)
r.put('/properties/:id/reject', c.reject)
r.get('/users', c.users)
r.put('/users/:id/verify', c.verifyUser)
r.put('/users/:id/reject-verification', c.rejectUser)
r.delete('/users/:id', c.removeUser)
r.get('/bookings', c.bookings)
r.get('/partners', pc.adminList)
r.delete('/partners/:id', pc.adminRemove)
r.get('/settings', c.getSettings)
r.put('/settings', c.updateSettings)
r.get('/refunds', c.refunds)
r.put('/refunds/:id/complete', c.completeRefund)
r.put('/refunds/:id/retry', c.retryRefund)
r.get('/reviews', c.reviews)
r.delete('/reviews/:id', c.removeReview)
export default r
