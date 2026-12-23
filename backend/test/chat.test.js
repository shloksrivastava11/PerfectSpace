import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanText, sideOf, otherSide, ChatError, MAX_LEN } from '../src/services/chat-core.js'

test('messages are trimmed and tidied', () => {
  assert.equal(cleanText('  hello  '), 'hello')
  assert.equal(cleanText('a\r\nb'), 'a\nb')
  assert.equal(cleanText('a\n\n\n\n\nb'), 'a\n\nb')
  assert.equal(cleanText('hi\u0000 there\u0007'), 'hi there')
  assert.equal(cleanText('नमस्ते 🙏'), 'नमस्ते 🙏')
})
test('empty, non-text and too long messages are refused', () => {
  for (const bad of ['', '   \n  ', undefined, null, 5, {}, ['x']]) assert.throws(() => cleanText(bad), ChatError)
  assert.equal(cleanText('x'.repeat(MAX_LEN)).length, MAX_LEN)
  assert.throws(() => cleanText('x'.repeat(MAX_LEN + 1)), /too long/)
})
test('only the two people in a chat get a side', () => {
  const conv = { student: 'abc123', owner: { toString: () => 'def456' } }
  assert.equal(sideOf(conv, 'abc123'), 'student')
  assert.equal(sideOf(conv, 'def456'), 'owner')
  assert.equal(sideOf(conv, 'zzz'), null)
  assert.equal(otherSide('student'), 'owner'); assert.equal(otherSide('owner'), 'student')
})
