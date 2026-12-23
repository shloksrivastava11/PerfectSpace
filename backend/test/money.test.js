import test from 'node:test'
import assert from 'node:assert/strict'
import { splitPayment, commissionOf, cancellationBreakdown, normalizeAmounts, toPaise, MoneyError } from '../src/services/money.js'

test('Rs 2,000 at 10%: Rs 200 commission, Rs 1,800 to owner', () => {
  assert.deepEqual(splitPayment(200000, 1000), { totalPaise: 200000, commissionBps: 1000, commissionPaise: 20000, ownerSharePaise: 180000 })
})
test('rounds half up and always adds back to the total', () => {
  assert.equal(commissionOf(12345, 1000), 1235) // 1234.5 -> 1235
  for (let i = 0; i < 5000; i++) {
    const total = Math.floor(Math.random() * 5e6), bps = Math.floor(Math.random() * 5001)
    const s = splitPayment(total, bps)
    assert.ok(Number.isInteger(s.commissionPaise) && Number.isInteger(s.ownerSharePaise))
    assert.equal(s.commissionPaise + s.ownerSharePaise, total)
    assert.ok(s.ownerSharePaise >= 0)
  }
})
test('0% and 50% commission', () => {
  assert.equal(splitPayment(100000, 0).ownerSharePaise, 100000)
  assert.equal(splitPayment(100000, 5000).commissionPaise, 50000)
})
test('rejects floats, negatives and bad rates', () => {
  assert.throws(() => splitPayment(10.5, 1000), MoneyError)
  assert.throws(() => splitPayment(-1, 1000), MoneyError)
  assert.throws(() => commissionOf(1000, 12.5), MoneyError)
  assert.throws(() => commissionOf(1000, 10001), MoneyError)
  assert.throws(() => toPaise('abc'), MoneyError)
})
test('75% refund of Rs 2,000 after the owner was paid', () => {
  const b = cancellationBreakdown({ totalPaise: 200000, commissionBps: 1000, refundPaise: 150000, ownerTransferredPaise: 180000 })
  assert.deepEqual(b, { refundPaise: 150000, cancellationChargesPaise: 50000, commissionOnRetainedPaise: 5000, ownerKeepsPaise: 45000, ownerReversalPaise: 135000 })
})
test('no transfer yet -> nothing to reverse', () => {
  assert.equal(cancellationBreakdown({ totalPaise: 200000, commissionBps: 1000, refundPaise: 200000 }).ownerReversalPaise, 0)
  assert.equal(cancellationBreakdown({ totalPaise: 200000, commissionBps: 1000, refundPaise: 100000, ownerTransferredPaise: 0 }).ownerReversalPaise, 0)
})
test('full refund reverses the whole owner share', () => {
  assert.equal(cancellationBreakdown({ totalPaise: 200000, commissionBps: 1000, refundPaise: 200000, ownerTransferredPaise: 180000 }).ownerReversalPaise, 180000)
})
test('platform ends with exactly the commission on the retained amount (random cases)', () => {
  for (let i = 0; i < 5000; i++) {
    const total = 100 + Math.floor(Math.random() * 5e6), bps = Math.floor(Math.random() * 5001), refund = Math.floor(Math.random() * (total + 1))
    const s = splitPayment(total, bps)
    const b = cancellationBreakdown({ totalPaise: total, commissionBps: bps, refundPaise: refund, ownerTransferredPaise: s.ownerSharePaise })
    assert.equal(s.commissionPaise + b.ownerReversalPaise - refund, b.commissionOnRetainedPaise) // platform money check
    assert.ok(b.ownerReversalPaise <= s.ownerSharePaise)
    assert.equal(b.ownerKeepsPaise + b.commissionOnRetainedPaise, b.cancellationChargesPaise)
  }
})
test('refund above the amount paid is refused', () => {
  assert.throws(() => cancellationBreakdown({ totalPaise: 1000, commissionBps: 1000, refundPaise: 1001 }), MoneyError)
})
test('old rupee amounts and new paise amounts stay in sync', () => {
  assert.deepEqual(normalizeAmounts({ amount: 2000 }), { amountPaise: 200000, amount: 2000 })
  assert.deepEqual(normalizeAmounts({ amountPaise: 150050 }), { amountPaise: 150050, amount: 1500.5 })
  assert.deepEqual(normalizeAmounts({}), { amountPaise: 0, amount: 0 })
  assert.throws(() => normalizeAmounts({ amountPaise: 10.5 }), MoneyError)
})
