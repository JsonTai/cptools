import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outfile = path.join(root, 'node_modules', '.cache', 'model-test.cjs')
await build({
  entryPoints: [path.join(root, 'src/lib/model.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  outfile,
  logLevel: 'error',
})
const require = createRequire(import.meta.url)
const M = require(outfile)

let passed = 0
function test(name, fn) {
  try {
    fn()
    passed++
    console.log(`  ok  ${name}`)
  } catch (err) {
    console.error(`FAIL  ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

const comb = (n, k) => {
  let r = 1
  for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1)
  return Math.round(r)
}
const keys = (arr, t) => {
  const out = new Set()
  const walk = (start, cur) => {
    if (cur.length === t) { out.add(cur.join('-')); return }
    for (let i = start; i < arr.length; i++) walk(i + 1, [...cur, arr[i]])
  }
  walk(0, [])
  return out
}

console.log('CC-OPT v3 model tests')

test('model specs match game rules', () => {
  assert.equal(M.MODEL_SPECS.ssq.mainCount, 6)
  assert.equal(M.MODEL_SPECS.ssq.mainMax, 33)
  assert.equal(M.MODEL_SPECS.ssq.subCount, 1)
  assert.equal(M.MODEL_SPECS.dlt.mainCount, 5)
  assert.equal(M.MODEL_SPECS.dlt.mainMax, 35)
  assert.equal(M.MODEL_SPECS.dlt.subCount, 2)
})

test('structural validator rejects out-of-range / duplicate / extreme structures', () => {
  assert.ok(M.isStructurallyValid('ssq', [2, 9, 14, 21, 27, 31]))
  assert.ok(!M.isStructurallyValid('ssq', [1, 2, 3, 4, 5, 6]))       // 和值过低
  assert.ok(!M.isStructurallyValid('ssq', [1, 2, 3, 4, 5, 33]))      // 含 4 连号
  assert.ok(!M.isStructurallyValid('ssq', [10, 10, 14, 21, 27, 31]))  // 重复
  assert.ok(!M.isStructurallyValid('ssq', [2, 9, 14, 21, 27, 34]))    // 超范围
  assert.ok(M.isStructurallyValid('dlt', [3, 12, 19, 27, 34]))
  assert.ok(!M.isStructurallyValid('dlt', [1, 2, 3, 4, 5]))
})

test('sampleTicket: 4000 samples per game are valid and within ranges', () => {
  for (const game of ['ssq', 'dlt']) {
    const spec = M.MODEL_SPECS[game]
    const seen = new Map()
    for (let i = 0; i < 4000; i++) {
      const t = M.sampleTicket(game)
      assert.ok(M.isStructurallyValid(game, t.main), `${game} invalid main ${t.main}`)
      assert.equal(t.main.length, spec.mainCount)
      assert.equal(t.sub.length, spec.subCount)
      assert.equal(new Set(t.main).size, spec.mainCount)
      assert.equal(new Set(t.sub).size, spec.subCount)
      for (const n of t.sub) assert.ok(n >= 1 && n <= spec.subMax)
      for (const n of t.main) seen.set(n, (seen.get(n) || 0) + 1)
    }
    // 每个主区号码都应被抽到（结构约束下仍有正概率）
    assert.equal(seen.size, spec.mainMax, `${game} some numbers never sampled`)
    // 边际频率不应过于集中（均匀性粗检）
    const counts = [...seen.values()]
    const avg = 4000 * spec.mainCount / spec.mainMax
    assert.ok(Math.min(...counts) > avg * 0.55, `${game} marginal too skewed: min ${Math.min(...counts)}`)
    assert.ok(Math.max(...counts) < avg * 1.55, `${game} marginal too skewed: max ${Math.max(...counts)}`)
  }
})

test('dailyRecommendation: deterministic per day, changes across days, valid', () => {
  for (const game of ['ssq', 'dlt']) {
    const a = M.dailyRecommendation(game, '2026-12-21')
    const b = M.dailyRecommendation(game, '2026-12-21')
    const c = M.dailyRecommendation(game, '2026-12-22')
    assert.deepEqual(a, b)
    assert.notDeepEqual(a.main, c.main)
    assert.equal(a.version, M.MODEL_VERSION)
    assert.ok(M.isStructurallyValid(game, a.main))
    assert.notEqual(M.dailyRecommendation('ssq', '2026-12-21').main.join(','),
      M.dailyRecommendation('dlt', '2026-12-21').main.join(','))
  }
  // 连续 60 天不重复（极小概率碰撞，若失败说明种子/抽样有问题）
  const set = new Set()
  for (let d = 1; d <= 60; d++) {
    const key = `2026-01-${String(d).padStart(2, '0')}`
    const p = M.dailyRecommendation('ssq', key)
    set.add(p.main.join(',') + '|' + p.sub.join(','))
  }
  assert.ok(set.size >= 59, `daily recommendations repeat too much: ${set.size}/60`)
})

test('spreadTickets: all valid & unique, covers near-max distinct t-subsets', () => {
  for (const [game, count] of [['ssq', 20], ['dlt', 12]]) {
    const spec = M.MODEL_SPECS[game]
    const list = M.spreadTickets(game, count, M.mulberry32(20261221))
    assert.equal(list.length, count)
    const ticketKeys = new Set()
    const covered = new Set()
    for (const t of list) {
      assert.ok(M.isStructurallyValid(game, t.main))
      const key = t.main.join(',')
      assert.ok(!ticketKeys.has(key), 'duplicate ticket')
      ticketKeys.add(key)
      for (const k of keys(t.main, spec.coverT)) covered.add(k)
      assert.equal(t.sub.length, spec.subCount)
      assert.equal(new Set(t.sub).size, spec.subCount)
    }
    const maxCovered = count * comb(spec.mainCount, spec.coverT)
    assert.ok(covered.size >= Math.floor(maxCovered * 0.95),
      `${game} covered ${covered.size}/${maxCovered} t-subsets`)
  }
})

test('coveringDesign: complete coverage for small wheels', () => {
  for (const [game, poolSize, maxExpected] of [['ssq', 9, 12], ['dlt', 8, 9]]) {
    const spec = M.MODEL_SPECS[game]
    const pool = Array.from({ length: poolSize }, (_, i) => i + 1)
    const tickets = M.coveringDesign(game, pool)
    assert.equal(M.countUncovered(game, pool, tickets), 0, `${game} wheel not fully covered`)
    assert.ok(tickets.length <= maxExpected, `${game} greedy tickets ${tickets.length} > ${maxExpected}`)
    for (const t of tickets) assert.equal(t.length, spec.mainCount)
    assert.equal(M.countUncovered(game, pool, tickets), 0)
  }
})

test('structural constraints match historical central ranges', () => {
  assert.deepEqual([...M.MODEL_SPECS.ssq.sumRange], [74, 128])
  assert.deepEqual([...M.MODEL_SPECS.dlt.sumRange], [58, 116])
  // 覆盖 t 对应保底奖级：双色球 4 红、大乐透 3 前区
  assert.equal(M.MODEL_SPECS.ssq.coverT, 4)
  assert.equal(M.MODEL_SPECS.dlt.coverT, 3)
})

console.log(`\n${passed} tests passed`)
