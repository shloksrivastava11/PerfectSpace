// All money is handled as INTEGER PAISE (1 rupee = 100 paise). Never use floats for amounts.
// Pure functions: no database, no network, easy to test.
export class MoneyError extends Error {}

export const isPaise = (n) => Number.isSafeInteger(n) && n >= 0
export const assertPaise = (n, name = 'amount') => { if (!isPaise(n)) throw new MoneyError(`${name} must be a whole number of paise (0 or more)`); return n }
export const toPaise = (rupees) => { const n = Math.round(Number(rupees) * 100); return assertPaise(n, 'rupees') }
export const toRupees = (paise) => assertPaise(paise) / 100

// commission = total x bps / 10000, rounded half up. bps = basis points (1000 = 10%).
export const commissionOf = (totalPaise, bps) => {
  assertPaise(totalPaise, 'total')
  if (!Number.isInteger(bps) || bps < 0 || bps > 10000) throw new MoneyError('commission must be 0 to 10000 basis points')
  return Math.floor((totalPaise * bps + 5000) / 10000)
}

// What PerfectSpace keeps and what the owner gets when a customer pays `totalPaise`.
export const splitPayment = (totalPaise, bps) => {
  const commissionPaise = commissionOf(totalPaise, bps)
  return { totalPaise, commissionBps: bps, commissionPaise, ownerSharePaise: totalPaise - commissionPaise }
}

// Refund of `refundPaise` out of `totalPaise`. The part the customer does not get back (cancellation charges)
// is split with the same commission rate. `ownerTransferredPaise` is what was actually transferred to the owner
// (0 if no transfer happened yet -> nothing to reverse).
export const cancellationBreakdown = ({ totalPaise, commissionBps, refundPaise, ownerTransferredPaise = 0 }) => {
  assertPaise(totalPaise, 'total'); assertPaise(refundPaise, 'refund'); assertPaise(ownerTransferredPaise, 'transferred amount')
  if (refundPaise > totalPaise) throw new MoneyError('refund cannot be more than the amount paid')
  const retainedPaise = totalPaise - refundPaise // cancellation charges
  const commissionOnRetainedPaise = commissionOf(retainedPaise, commissionBps)
  const ownerKeepsPaise = retainedPaise - commissionOnRetainedPaise
  const ownerReversalPaise = ownerTransferredPaise > 0 ? Math.max(0, ownerTransferredPaise - ownerKeepsPaise) : 0
  return { refundPaise, cancellationChargesPaise: retainedPaise, commissionOnRetainedPaise, ownerKeepsPaise, ownerReversalPaise }
}

// Keep `amount` (rupees, old field) and `amountPaise` (new, exact) in sync.
export const normalizeAmounts = ({ amount, amountPaise }) => {
  if (amountPaise !== undefined && amountPaise !== null) { assertPaise(amountPaise, 'amountPaise'); return { amountPaise, amount: amountPaise / 100 } }
  const p = toPaise(amount ?? 0)
  return { amountPaise: p, amount: p / 100 }
}
