import type { GameType } from '../types'

export interface NumStat {
  num: number
  count: number       // 出现次数
  freq: number        // 出现频率 %
  missing: number     // 当前遗漏期数
  maxMissing: number  // 最大遗漏
  hot: boolean        // 热号
}

export interface AnalysisResult {
  game: GameType
  periods: number
  stats: NumStat[]
  hotNums: number[]
  coldNums: number[]
  oddEven: { odd: number; even: number; avgOdd: number }
  bigSmall: { big: number; small: number; avgBig: number }
  zones: { name: string; count: number; pct: number }[]
  sumTrend: { no: string; sum: number }[]
  avgSum: number
}

const range = (max: number) => Array.from({ length: max }, (_, i) => i + 1)

/** 遗漏值：从最近一期往回数，距上次出现的期数 */
function missingOf(draws: number[][], num: number) {
  for (let i = 0; i < draws.length; i++) {
    if (draws[i].includes(num)) return i
  }
  return draws.length
}
function maxMissingOf(draws: number[][], num: number) {
  let max = 0, cur = 0
  for (const d of draws) {
    if (d.includes(num)) { cur = 0 } else { cur++; if (cur > max) max = cur }
  }
  return max
}

/** 双色球红球区分析；蓝球单独统计由调用方复用逻辑 */
function analyzeZone(draws: number[][], maxNum: number, periods: number) {
  const all = range(maxNum)
  const counts = Object.fromEntries(all.map(n => [n, 0]))
  for (const d of draws) for (const n of d) counts[n] = (counts[n] ?? 0) + 1
  const total = draws.length || 1
  const stats: NumStat[] = all.map(n => ({
    num: n,
    count: counts[n],
    freq: Math.round(counts[n] / total * 1000) / 10,
    missing: missingOf(draws, n),
    maxMissing: maxMissingOf(draws, n),
    hot: counts[n] >= total * 0.16,
  }))
  const sorted = [...stats].sort((a, b) => b.count - a.count)
  return {
    stats,
    hotNums: sorted.slice(0, 8).map(s => s.num),
    coldNums: [...stats].sort((a, b) => a.count - b.count).slice(0, 8).map(s => s.num),
  }
}

export function analyzeSSQ(draws: { red: number[]; blue: number; no: string }[]): AnalysisResult {
  const reds = draws.map(d => d.red)
  const { stats, hotNums, coldNums } = analyzeZone(reds, 33, draws.length)
  const zoneDefs = [
    { name: '一区 01-11', test: (n: number) => n <= 11 },
    { name: '二区 12-22', test: (n: number) => n >= 12 && n <= 22 },
    { name: '三区 23-33', test: (n: number) => n >= 23 },
  ]
  const zoneCount = [0, 0, 0]
  let oddSum = 0, bigSum = 0, sumTotal = 0
  const sumTrend: { no: string; sum: number }[] = []
  for (const d of draws) {
    d.red.forEach((n, idx) => {
      if (n % 2 === 1) oddSum++
      if (n >= 17) bigSum++
      zoneDefs.forEach((z, zi) => { if (z.test(n)) zoneCount[zi]++ })
    })
    const s = d.red.reduce((a, b) => a + b, 0)
    sumTotal += s
    sumTrend.push({ no: d.no, sum: s })
  }
  const totalBalls = draws.length * 6 || 1
  return {
    game: 'ssq', periods: draws.length, stats, hotNums, coldNums,
    oddEven: { odd: Math.round(oddSum / totalBalls * 100), even: Math.round((totalBalls - oddSum) / totalBalls * 100), avgOdd: Math.round(oddSum / draws.length * 10) / 10 },
    bigSmall: { big: Math.round(bigSum / totalBalls * 100), small: Math.round((totalBalls - bigSum) / totalBalls * 100), avgBig: Math.round(bigSum / draws.length * 10) / 10 },
    zones: zoneDefs.map((z, i) => ({ name: z.name, count: zoneCount[i], pct: Math.round(zoneCount[i] / totalBalls * 100) })),
    sumTrend: sumTrend.slice(0, 20).reverse(),
    avgSum: Math.round(sumTotal / draws.length),
  }
}

export function analyzeDLT(draws: { front: number[]; back: number[]; no: string }[]): AnalysisResult {
  const fronts = draws.map(d => d.front)
  const { stats, hotNums, coldNums } = analyzeZone(fronts, 35, draws.length)
  const zoneDefs = [
    { name: '一区 01-12', test: (n: number) => n <= 12 },
    { name: '二区 13-24', test: (n: number) => n >= 13 && n <= 24 },
    { name: '三区 25-35', test: (n: number) => n >= 25 },
  ]
  const zoneCount = [0, 0, 0]
  let oddSum = 0, bigSum = 0, sumTotal = 0
  const sumTrend: { no: string; sum: number }[] = []
  for (const d of draws) {
    d.front.forEach(n => {
      if (n % 2 === 1) oddSum++
      if (n >= 18) bigSum++
      zoneDefs.forEach((z, zi) => { if (z.test(n)) zoneCount[zi]++ })
    })
    const s = d.front.reduce((a, b) => a + b, 0)
    sumTotal += s
    sumTrend.push({ no: d.no, sum: s })
  }
  const totalBalls = draws.length * 5 || 1
  return {
    game: 'dlt', periods: draws.length, stats, hotNums, coldNums,
    oddEven: { odd: Math.round(oddSum / totalBalls * 100), even: Math.round((totalBalls - oddSum) / totalBalls * 100), avgOdd: Math.round(oddSum / draws.length * 10) / 10 },
    bigSmall: { big: Math.round(bigSum / totalBalls * 100), small: Math.round((totalBalls - bigSum) / totalBalls * 100), avgBig: Math.round(bigSum / draws.length * 10) / 10 },
    zones: zoneDefs.map((z, i) => ({ name: z.name, count: zoneCount[i], pct: Math.round(zoneCount[i] / totalBalls * 100) })),
    sumTrend: sumTrend.slice(0, 20).reverse(),
    avgSum: Math.round(sumTotal / draws.length),
  }
}

/** 回测结果：某策略在回测期内的平均命中数 */
export interface BacktestRow {
  mode: 'random' | 'hot' | 'cold' | 'balance'
  label: string
  avgHit: number       // 平均命中主区个数
  hitRate: number      // 至少命中一半主区的期数占比 %
  best: number         // 单期最高命中
}

/**
 * 策略回测：用历史数据滚动训练→预测下一期→比对实际，评估各策略表现。
 * 仅作参考娱乐，历史规律不代表未来。
 */
export function backtest(game: GameType, draws: { main: number[]; no: string }[], maxNum: number, mainCount: number): BacktestRow[] {
  const modes: ('random' | 'hot' | 'cold' | 'balance')[] = ['random', 'hot', 'cold', 'balance']
  const labels = { random: '纯随机', hot: '偏热号', cold: '偏冷号', balance: '均衡' }
  const window = 60  // 每期用前60期训练
  const testCount = Math.min(80, Math.max(0, draws.length - window - 1))
  if (testCount <= 0) return modes.map(m => ({ mode: m, label: labels[m], avgHit: 0, hitRate: 0, best: 0 }))

  const result: BacktestRow[] = modes.map(m => ({ mode: m, label: labels[m], avgHit: 0, hitRate: 0, best: 0 }))

  for (let t = 0; t < testCount; t++) {
    const train = draws.slice(t, t + window)
    const actual = draws[t + window].main
    // 训练区统计（构造简化 NumStat）
    const counts = Object.fromEntries(range(maxNum).map(n => [n, 0]))
    for (const d of train) for (const n of d.main) counts[n] = (counts[n] ?? 0) + 1
    const stats: NumStat[] = range(maxNum).map(n => ({
      num: n, count: counts[n], freq: Math.round(counts[n] / train.length * 1000) / 10,
      missing: missingOf(train.map(d => d.main), n), maxMissing: 0, hot: counts[n] >= train.length * 0.16,
    }))
    for (const row of result) {
      const pick = weightedPick(stats, mainCount, row.mode, maxNum)
      const hit = pick.filter(n => actual.includes(n)).length
      row.avgHit += hit
      row.best = Math.max(row.best, hit)
      if (hit >= Math.ceil(mainCount / 2)) row.hitRate++
    }
  }
  for (const row of result) {
    row.avgHit = Math.round(row.avgHit / testCount * 100) / 100
    row.hitRate = Math.round(row.hitRate / testCount * 100)
  }
  return result
}

/** 加权随机选号：基于历史频率 + 遗漏回补，权重可调 */
export function weightedPick(stats: NumStat[], count: number, mode: 'random' | 'hot' | 'cold' | 'balance', maxNum: number): number[] {
  const pool = [...stats]
  const weight = (s: NumStat) => {
    const base = 1 + s.freq / 10
    if (mode === 'hot') return base * (s.hot ? 3 : 1)
    if (mode === 'cold') return 1 + s.missing / 8 + (s.hot ? 0 : 1)
    if (mode === 'balance') return base * (s.hot ? 1.5 : 1) + s.missing / 12
    return 1
  }
  const picked: number[] = []
  const work = [...pool]
  for (let i = 0; i < count && work.length; i++) {
    const weights = work.map(weight)
    const total = weights.reduce((a, b) => a + b, 0)
    let r = Math.random() * total
    let idx = 0
    for (; idx < work.length; idx++) { r -= weights[idx]; if (r <= 0) break }
    picked.push(work[Math.min(idx, work.length - 1)].num)
    work.splice(Math.min(idx, work.length - 1), 1)
  }
  return picked.sort((a, b) => a - b)
}
