import { build } from 'esbuild'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cache = path.join(root, 'node_modules', '.cache')
for (const [entry, out] of [['src/lib/prize.ts', 'prize-test.cjs'], ['src/lib/datasource.ts', 'datasource-test.cjs']]) {
  await build({ entryPoints: [path.join(root, entry)], bundle: true, format: 'cjs', platform: 'node', outfile: path.join(cache, out), logLevel: 'error' })
}
const require = createRequire(import.meta.url)
const P = require(path.join(cache, 'prize-test.cjs'))
const D = require(path.join(cache, 'datasource-test.cjs'))

let passed = 0, failed = 0
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok  ${name}`) }
  catch (err) { failed++; console.error(`FAIL  ${name}`); console.error(err.message || err) }
}

// ===== 判奖：双色球全部 (rh, bh) 组合 =====
test('SSQ 判奖全表与官方奖级一致', () => {
  const expect = {
    '0,0': 0, '0,1': 6, '1,0': 0, '1,1': 6, '2,0': 0, '2,1': 6,
    '3,0': 0, '3,1': 5, '4,0': 5, '4,1': 4, '5,0': 4, '5,1': 3, '6,0': 2, '6,1': 1,
  }
  for (const [key, lv] of Object.entries(expect)) {
    const [rh, bh] = key.split(',').map(Number)
    const r = P.judgeSSQ(rh, !!bh)
    assert.equal(r?.level ?? 0, lv, `SSQ ${rh}+${bh} 期望 ${lv} 实际 ${r?.level ?? 0}`)
  }
})

// ===== 判奖：大乐透全部 (fh, bh) 组合 =====
test('DLT 判奖全表与官方奖级一致', () => {
  const expect = {}
  const set = (levels, arr) => arr.forEach(([f, b]) => { expect[`${f},${b}`] = levels })
  set(1, [[5, 2]]); set(2, [[5, 1]]); set(3, [[5, 0]]); set(4, [[4, 2]]); set(5, [[4, 1]])
  set(6, [[3, 2]]); set(7, [[4, 0]]); set(8, [[3, 1], [2, 2]])
  set(9, [[3, 0], [2, 1], [1, 2], [0, 2]])
  for (let f = 0; f <= 5; f++) for (let b = 0; b <= 2; b++) {
    const lv = expect[`${f},${b}`] ?? 0
    const r = P.judgeDLT(f, b)
    assert.equal(r?.level ?? 0, lv, `DLT ${f}+${b} 期望 ${lv} 实际 ${r?.level ?? 0}`)
  }
})

// ===== checkWin：双色球 / 大乐透 / 追加 =====
const ssqDraw = { no: '2026146', date: '2026-12-20', red: [1, 2, 3, 4, 5, 6], blue: 8, prizes: [] }
const dltDraw = { no: '26146', date: '2026-12-21', front: [1, 2, 3, 4, 5], back: [6, 7], prizes: [{ level: '二等奖', amount: 200000 }, { level: '八等奖', amount: 15 }] }

test('checkWin SSQ 5+1 = 三等奖 3000 且带开奖明细', () => {
  const r = P.checkWin({ game: 'ssq', red: [1, 2, 3, 4, 5, 9], blue: 8 }, ssqDraw)
  assert.equal(r.won, true); assert.equal(r.level, 3); assert.equal(r.amount, 3000)
  assert.equal(r.redHit, 5); assert.equal(r.blueHit, 1)
  assert.deepEqual(r.drawRed, [1, 2, 3, 4, 5, 6])
})

test('checkWin DLT 3+1 = 八等奖 15 元', () => {
  const r = P.checkWin({ game: 'dlt', front: [1, 2, 3, 9, 10], back: [6, 12] }, dltDraw)
  assert.equal(r.won, true); assert.equal(r.level, 8); assert.equal(r.amount, 15)
  assert.equal(r.frontHit, 3); assert.equal(r.backHit, 1); assert.equal(r.addonAmount, 0)
})

test('checkWin DLT 追加：二等奖追加奖金 = 基础奖金 80%', () => {
  const r = P.checkWin({ game: 'dlt', addon: true, front: [1, 2, 3, 4, 5], back: [6, 12] }, dltDraw)
  assert.equal(r.level, 2); assert.equal(r.amount, 200000); assert.equal(r.addonAmount, 160000)
  const noAddon = P.checkWin({ game: 'dlt', addon: false, front: [1, 2, 3, 4, 5], back: [6, 12] }, dltDraw)
  assert.equal(noAddon.addonAmount, 0)
})

test('checkWin DLT 追加不影响固定奖', () => {
  const r = P.checkWin({ game: 'dlt', addon: true, front: [1, 2, 3, 9, 10], back: [6, 12] }, dltDraw)
  assert.equal(r.level, 8); assert.equal(r.amount, 15); assert.equal(r.addonAmount, 0)
})

// ===== 期号推算：开奖时刻 / 跨天 =====
const hist = D.getBuiltin()
test('快照元数据与最新期号', () => {
  assert.ok(D.SNAPSHOT_DATE, 'SNAPSHOT_DATE 非空')
  assert.equal(hist.ssq.length, 600); assert.equal(hist.dlt.length, 600)
  assert.ok(hist.ssq[0].date >= '2026-12-15', `快照偏旧: ${hist.ssq[0].date}`)
})

test('currentIssue SSQ：开奖前 → 当天开奖日；过 21:15 → 下一开奖日', () => {
  const before = D.currentIssue('ssq', hist, new Date('2026-12-22T13:00:00')) // 周二
  assert.equal(before.no, '2026147')
  assert.equal(before.drawDate.getDate(), 22); assert.equal(before.drawDate.getHours(), 21); assert.equal(before.drawDate.getMinutes(), 15)
  const after = D.currentIssue('ssq', hist, new Date('2026-12-22T21:16:00'))
  assert.equal(after.no, '2026148')
  assert.equal(after.drawDate.getDate(), 24); assert.equal(after.drawDate.getHours(), 21)
})

test('currentIssue SSQ：跨天（午夜后）期号不回转', () => {
  const midnight = D.currentIssue('ssq', hist, new Date('2026-12-23T00:05:00'))
  assert.equal(midnight.no, '2026148')
  assert.equal(midnight.drawDate.getDate(), 24)
})

test('currentIssue DLT：非开奖日指向下一个开奖日，开奖时刻后顺延', () => {
  const tue = D.currentIssue('dlt', hist, new Date('2026-12-22T13:00:00')) // 周二 → 周三 12/23
  assert.equal(tue.no, '26147'); assert.equal(tue.drawDate.getDate(), 23)
  const after = D.currentIssue('dlt', hist, new Date('2026-12-23T21:16:00')) // 过周三 → 周六 12/26
  assert.equal(after.no, '26148'); assert.equal(after.drawDate.getDate(), 26)
})

console.log(`\n${passed} tests passed${failed ? `, ${failed} failed` : ''}`)
if (failed) process.exit(1)
