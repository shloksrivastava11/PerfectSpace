import test from 'node:test'
import assert from 'node:assert/strict'
process.env.JWT_SECRET = 'test-secret'
const { signProof, checkProof } = await import('../src/services/email-proof.js')

test('a fresh proof is accepted for the same email only', () => {
  const t = signProof('a@x.com', 1000)
  assert.equal(checkProof(t, 'a@x.com', 2000), 'ok')
  assert.equal(checkProof(t, 'b@x.com', 2000), 'mismatch')
})
test('it expires after 30 minutes', () => {
  const t = signProof('a@x.com', 0)
  assert.equal(checkProof(t, 'a@x.com', 30 * 60 * 1000), 'ok')
  assert.equal(checkProof(t, 'a@x.com', 30 * 60 * 1000 + 1), 'expired')
})
test('tampered, empty and foreign tokens are refused', () => {
  const t = signProof('a@x.com', 1000), [d, s] = t.split('.')
  const forged = Buffer.from(JSON.stringify({ e: 'b@x.com', x: 9e15 })).toString('base64url')
  for (const bad of [undefined, '', 'abc', 'a.b', `${forged}.${s}`, `${d}.${s}x`, `${d}.`, 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEifQ.sig']) assert.equal(checkProof(bad, 'a@x.com', 2000), 'invalid', String(bad))
})
test('a proof signed with another secret is refused', () => {
  const t = signProof('a@x.com', 1000)
  process.env.JWT_SECRET = 'another-secret'
  assert.equal(checkProof(t, 'a@x.com', 2000), 'invalid')
  process.env.JWT_SECRET = 'test-secret'
})
