// Commission and cancellation/refund policy rules (pure functions). The admin edits the values; these functions apply them.
export class PolicyError extends Error {}

export const DEFAULT_COMMISSION_BPS = 1000 // 10%
export const DEFAULT_POLICY = {
  // The first tier whose minHours is <= hours left before check-in applies. Percent is the share refunded.
  tiers: [{ minHours: 48, percent: 100 }, { minHours: 24, percent: 75 }, { minHours: 0, percent: 50 }],
  ownerRejectPercent: 100, // owner rejects the booking
  ownerCancelPercent: 100, // owner cancels an approved booking
  allowAfterCheckIn: false, // can a student still cancel after the check-in time has passed?
  checkInHourIST: 0, // check-in time on the move-in date, hour in IST (0 = 00:00)
}

const int = (v, name, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new PolicyError(`${name} must be a whole number from ${min} to ${max}`); return v }

// Returns clean values or throws PolicyError with a message that can be shown to the admin.
export function validateSettings({ commissionBps, refundPolicy }) {
  const bps = int(commissionBps, 'Commission (basis points)', 0, 5000)
  const p = refundPolicy || {}
  if (!Array.isArray(p.tiers) || p.tiers.length < 1 || p.tiers.length > 6) throw new PolicyError('Add 1 to 6 refund tiers')
  const tiers = p.tiers.map((t, i) => ({ minHours: int(t.minHours, `Tier ${i + 1} hours`, 0, 720), percent: int(t.percent, `Tier ${i + 1} percent`, 0, 100) }))
  tiers.forEach((t, i) => {
    if (i > 0 && t.minHours >= tiers[i - 1].minHours) throw new PolicyError('Tiers must go from the most notice to the least notice')
    if (i > 0 && t.percent > tiers[i - 1].percent) throw new PolicyError('Less notice cannot give a bigger refund than more notice')
  })
  if (tiers[tiers.length - 1].minHours !== 0) throw new PolicyError('The last tier must start at 0 hours so every cancellation is covered')
  if (typeof p.allowAfterCheckIn !== 'boolean') throw new PolicyError('Choose whether cancelling after check-in is allowed')
  return {
    commissionBps: bps,
    refundPolicy: { tiers, ownerRejectPercent: int(p.ownerRejectPercent, 'Owner rejects: refund percent', 0, 100), ownerCancelPercent: int(p.ownerCancelPercent, 'Owner cancels: refund percent', 0, 100), allowAfterCheckIn: p.allowAfterCheckIn, checkInHourIST: int(p.checkInHourIST, 'Check-in hour', 0, 23) },
  }
}

const IST_MS = 330 * 60 * 1000
// moveInDate is stored as a date-only value (UTC midnight of the chosen day).
export const checkInAt = (moveInDate, hourIST = 0) => {
  const d = new Date(moveInDate)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hourIST) - IST_MS)
}

// by: 'student' (customer cancels) | 'owner_reject' | 'owner_cancel'
export function evaluateCancellation({ policy, by, totalPaise, moveInDate, now = new Date() }) {
  const pct = (percent, extra = {}) => ({ eligible: true, percent, refundPaise: Math.floor((totalPaise * percent) / 100), ...extra }) // rounds down, never refunds extra
  if (by === 'owner_reject') return pct(policy.ownerRejectPercent, { rule: 'Owner rejected the booking' })
  if (by === 'owner_cancel') return pct(policy.ownerCancelPercent, { rule: 'Owner cancelled the booking' })
  if (by !== 'student') throw new PolicyError('Unknown cancellation type')
  const hoursBefore = (checkInAt(moveInDate, policy.checkInHourIST) - now) / 3600000
  if (hoursBefore < 0 && !policy.allowAfterCheckIn) return { eligible: false, percent: 0, refundPaise: 0, hoursBefore, reason: 'The check-in time has passed, so this booking can no longer be cancelled online' }
  const tier = policy.tiers.find((t) => hoursBefore >= t.minHours) || policy.tiers[policy.tiers.length - 1]
  return pct(tier.percent, { hoursBefore, tierMinHours: tier.minHours, rule: `Cancelled ${tier.minHours}+ hours before check-in` })
}
