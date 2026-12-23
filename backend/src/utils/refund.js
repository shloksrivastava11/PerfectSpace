import Booking from '../models/Booking.js'
const keyId = () => process.env.RAZORPAY_KEY_ID, secret = () => process.env.RAZORPAY_KEY_SECRET
export const gatewayLive = () => !!(keyId() && secret())
const auth = () => ({ Authorization: 'Basic ' + Buffer.from(`${keyId()}:${secret()}`).toString('base64') })

// Called when a paid booking is rejected or cancelled. Does not save; the caller saves the booking.
// Razorpay live -> refund goes straight back to the original payment method.
// Otherwise (demo mode, or the gateway refused) -> "refund_pending": the admin sends it to the student's saved UPI/bank and marks it done.
export async function startRefund(b) {
  if (b.paymentStatus !== 'paid') return
  if (gatewayLive() && b.paymentId && !String(b.paymentId).startsWith('demo_')) {
    try {
      const r = await fetch(`https://api.razorpay.com/v1/payments/${b.paymentId}/refund`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...auth() },
        body: JSON.stringify({ amount: Math.round(b.amount * 100), notes: { bookingId: String(b._id) } }),
      })
      const o = await r.json()
      if (r.ok) { b.paymentStatus = 'refunded'; b.refundId = o.id; b.refundedAt = new Date(); b.refundNote = 'Refunded to your original payment method'; return }
      console.error('Razorpay refund failed:', o.error?.description)
    } catch (e) { console.error('Razorpay refund error:', e.message) }
  }
  b.paymentStatus = 'refund_pending'
}

// Deleting a property/user must never swallow money: paid bookings are cancelled + refunded and kept as records; the rest are deleted.
export async function refundAndClean(filter) {
  for (const b of await Booking.find({ ...filter, paymentStatus: 'paid' })) {
    if (['pending', 'approved'].includes(b.status)) b.status = 'cancelled'
    await startRefund(b); await b.save()
  }
  await Booking.deleteMany({ ...filter, paymentStatus: 'none' })
}
