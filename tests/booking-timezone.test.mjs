import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'

const require = createRequire(import.meta.url)

function load(path, seams = {}, cache = new Map()) {
  if (cache.has(path)) return cache.get(path).exports
  const mod = { exports: {} }
  cache.set(path, mod)
  const js = ts.transpileModule(readFileSync(new URL(`../${path}.ts`, import.meta.url), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText
  const localRequire = (id) => Object.hasOwn(seams, id) ? seams[id]
    : id.startsWith('@/') ? load(id.slice(2), seams, cache) : require(id)
  new Function('require', 'exports', 'module', js)(localRequire, mod.exports, mod)
  return mod.exports
}

const tz = load('lib/utils/timezone')
const madrid = 'Europe/Madrid'

test('wall clock becomes the real instant in winter and summer', () => {
  assert.equal(tz.toInstant('2026-12-11T12:30:00', madrid), '2026-12-11T11:30:00.000Z')
  assert.equal(tz.toInstant('2026-07-11T12:30:00', madrid), '2026-07-11T10:30:00.000Z')
  assert.equal(tz.toInstant('2026-12-11T12:30', madrid), '2026-12-11T11:30:00.000Z')
  assert.equal(tz.toInstant('2026-12-11T12:30:00Z', madrid), '2026-12-11T12:30:00.000Z')
  assert.equal(tz.timeIn('2026-12-11T11:30:00+00:00', madrid), '12:30')
})

test('invalid, skipped and repeated hours are rejected', () => {
  for (const value of ['nope', null, undefined, '2026-02-30T10:00:00', '2026-03-29T02:30:00', '2026-10-25T02:30:00']) {
    assert.equal(tz.toInstant(value, madrid), null)
  }
})

test('day bounds and calendar arithmetic follow the shop day', () => {
  assert.deepEqual(tz.dayBounds('2026-12-25', madrid), { from: '2026-12-24T23:00:00.000Z', to: '2026-12-25T23:00:00.000Z' })
  assert.equal(tz.dayBounds('2026-13-40', madrid), null)
  assert.equal(tz.addDaysKey('2026-12-31', 1), '2027-01-01')
  assert.equal(tz.addDaysKey('2026-12-01', -1), '2026-11-30')
  assert.equal(tz.dateKeyIn('2026-12-24T23:00:00Z', madrid), '2026-12-25')
})

test('availability hides booked, blocked and break slots at the shop time', async () => {
  const rows = {
    barbers: { shop_id: 'shop', is_active: true },
    shops: { name: 'Shop', timezone: madrid },
    services: { duration_min: 30 },
    schedules: [{ start_time: '09:00', end_time: '12:00', break_start: '11:00', break_end: '11:30' }],
    appointments: [{ starts_at: '2030-12-10T08:30:00+00:00', ends_at: '2030-12-10T09:00:00+00:00' }],
    blocked_slots: [{ starts_at: '2030-12-10T10:30:00+00:00', ends_at: '2030-12-10T11:00:00+00:00' }],
  }
  const from = (table) => {
    const result = { data: rows[table], error: null }
    const query = new Proxy({}, { get: (_, key) => key === 'then'
      ? (resolve) => resolve(result)
      : key === 'maybeSingle' ? async () => result : () => query })
    return query
  }
  const { GET } = load('app/api/availability/route', { '@/lib/supabase/admin': { supabaseAdmin: { from } } })
  const url = new URL('https://app.example.test/api/availability?barberId=b&serviceId=s&date=2030-12-10')
  const response = await GET({ nextUrl: url })
  assert.equal(response.status, 200)
  assert.deepEqual((await response.json()).slots, ['09:00', '10:00', '10:30'])
})
