// Progress of a booking request / scheduled visit / paid booking, as shown to the student.
const FLOW = {
  request: ['Request sent', 'Owner reviewing', 'Accepted'],
  visit: ['Visit requested', 'Owner reviewing', 'Visit confirmed'],
  online: ['Payment received', 'Owner reviewing', 'Booking confirmed'],
}
const STATES = { pending: ['done', 'now', 'todo'], approved: ['done', 'done', 'done'], rejected: ['done', 'done', 'bad'], cancelled: ['done', 'todo', 'bad'] }
const when = (t) => new Date(t).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
const stamp = (b, s) => b.timeline?.find((t) => t.status === s)?.at

export function trackSteps(b) {
  const labels = FLOW[b.type] || FLOW.request, states = STATES[b.status] || STATES.pending
  return labels.map((label, i) => ({
    label: i === 2 && b.status === 'rejected' ? 'Rejected by owner' : i === 2 && b.status === 'cancelled' ? 'Cancelled' : label,
    state: states[i], at: i === 0 ? b.createdAt : i === 2 ? stamp(b, b.status) : undefined,
  }))
}

export function nextText(b) {
  const paid = b.type === 'online'
  switch (b.status) {
    case 'pending': return b.type === 'visit' ? 'Waiting for the owner to confirm your visit.' : paid ? 'Payment received. Waiting for the owner to accept your booking. If the owner rejects it, you get a refund.' : 'Waiting for the owner to review your request.'
    case 'approved': return b.type === 'visit' ? `Your visit is confirmed${b.visitDate ? ' for ' + when(b.visitDate) : ''}. Call the owner if your plan changes.` : paid ? 'Your booking is confirmed. Call the owner to arrange your move-in.' : 'The owner accepted your request. Call the owner to finalise the details.'
    case 'rejected': return 'The owner could not accept this.' + (paid ? ' Your payment will be refunded.' : ' You can request another PG.')
    case 'cancelled': return 'You cancelled this.' + (paid ? ' Your refund is being processed.' : '')
    default: return ''
  }
}
