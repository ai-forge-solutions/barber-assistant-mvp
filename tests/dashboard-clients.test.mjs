import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanPhone, clientKey, parseClientKey } from '../lib/dashboard/client-key.ts'
import { formatPhone, matchesClient, phoneHref } from '../lib/dashboard/client-display.ts'

test('phones are stored dialable, Spanish by default', () => {
  for (const value of ['600 111 222', '+34 600-111-222', '0034600111222']) assert.equal(cleanPhone(value), '+34600111222')
  assert.equal(cleanPhone('+44 7700 900123'), '+447700900123')
  for (const value of ['', '12', 'abc', null, undefined, 600111222]) assert.equal(cleanPhone(value), null)
})

test('client keys keep accounts and shop records apart', () => {
  const id = '00000000-0000-4000-8000-000000000001'
  assert.deepEqual(parseClientKey(clientKey('account', id)), { kind: 'account', id })
  assert.deepEqual(parseClientKey(clientKey('manual', id)), { kind: 'manual', id })
  for (const value of [id, `x_${id}`, 'm_1', null]) assert.equal(parseClientKey(value), null)
})

test('search ignores accents and phone spacing', () => {
  const client = { fullName: 'Manuel García', email: '', phone: '+34600111222' }
  for (const query of ['', 'garcia', 'MANUEL', '600 111', '+34 600']) assert.ok(matchesClient(client, query), query)
  for (const query of ['lopez', '999']) assert.equal(matchesClient(client, query), false)
  assert.equal(formatPhone(client.phone), '600 111 222')
  assert.equal(phoneHref('+34 600 111 222', 'call'), 'tel:+34600111222')
})
