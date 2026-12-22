import historyRaw from '../data/history.json'
import type { HistoryData, SSQDraw, DLTDraw, DrawInfo, GameType } from '../types'

const BUILTIN = historyRaw as HistoryData
/** 内置快照数据日期（用于提示离线数据的时效） */
export const SNAPSHOT_DATE = BUILTIN.updatedAt || ''

const LEVEL_NAMES = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖', '七等奖', '八等奖', '九等奖']

/**
 * 数据源配置（按优先级排列，获取失败自动切换到下一个通道）。
 * - realtime 源：每 10 分钟更新的数据集，实时性最好（双色球主源）
 * - archive 源：每日更新的完整数据集，含全部奖级奖金
 * - official 源：官方接口（大乐透实时）
 */
interface SourceDef {
  name: string
  kind: 'realtime' | 'archive'
  base: string
}

// 双色球：实时数据集优先（10分钟更新），再每日数据集，最后官方接口
const SSQ_SOURCES: SourceDef[] = [
  { name: '实时数据', kind: 'realtime', base: 'https://cdn.jsdelivr.net/gh/midaug/dream-lottery@main/spider_data/ssq.json' },
  { name: '实时镜像', kind: 'realtime', base: 'https://fastly.jsdelivr.net/gh/midaug/dream-lottery@main/spider_data/ssq.json' },
  { name: '开奖库', kind: 'archive', base: 'https://cdn.jsdelivr.net/gh/terry2010/china-lottery-caipiao-data@main/data/ssq.json' },
  { name: '开奖库镜像', kind: 'archive', base: 'https://fastly.jsdelivr.net/gh/terry2010/china-lottery-caipiao-data@main/data/ssq.json' },
  { name: '开奖库备源', kind: 'archive', base: 'https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/ssq.json' },
]
// 大乐透：官方实时接口优先，再各数据集
const DLT_SOURCES: SourceDef[] = [
  { name: '体彩官方', kind: 'archive', base: '' }, // 空 base 表示官方接口
  { name: '开奖库', kind: 'archive', base: 'https://cdn.jsdelivr.net/gh/terry2010/china-lottery-caipiao-data@main/data/dlt.json' },
  { name: '开奖库镜像', kind: 'archive', base: 'https://fastly.jsdelivr.net/gh/terry2010/china-lottery-caipiao-data@main/data/dlt.json' },
  { name: '开奖库备源', kind: 'archive', base: 'https://raw.githubusercontent.com/terry2010/china-lottery-caipiao-data/main/data/dlt.json' },
]

// 内存缓存：存每期开奖详情（含奖金），供中奖比对使用
const drawStore: Record<GameType, Map<string, DrawInfo>> = { ssq: new Map(), dlt: new Map() }
// 记录最近一次各彩种实际成功的数据通道
const lastSource: Record<GameType, string> = { ssq: '内置快照', dlt: '内置快照' }

/** 取内置快照（离线保底） */
export function getBuiltin(): HistoryData {
  return { ...BUILTIN, ssq: [...BUILTIN.ssq], dlt: [...BUILTIN.dlt] }
}

/** 带超时的 fetch（防止某个通道卡死拖累整体） */
async function fetchWithTimeout(url: string, ms = 6000): Promise<Response> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await fetch(url, { cache: 'no-store', signal: ctrl.signal })
  } finally {
    clearTimeout(timer)
  }
}

/** 统一期号格式：5位(26142)补成7位(2026142)，7位保持 */
function normalizeNo(no: string): string {
  return /^\d{5}$/.test(no) ? '20' + no : no
}

/** 解析"实时数据集"(dream 格式：降序、5位期号、red/blue、prize1/prize2)，填充缓存 */
function parseRealtime(game: GameType, d: any, size: number): (SSQDraw | DLTDraw)[] {
  const arr: any[] = d?.data ?? []
  if (!arr.length) throw new Error('empty realtime dataset')
  const out: (SSQDraw | DLTDraw)[] = []
  for (const it of arr) {
    const no = normalizeNo(String(it.issue))
    // dream 数据集当前仅双色球有效，大乐透走 archive
    const red = (it.red ?? []).map(Number).sort((a: number, b: number) => a - b)
    const blue = Number(it.blue)
    const prizes = [
      { level: '一等奖', amount: Number(it.prize1) || 0 },
      { level: '二等奖', amount: Number(it.prize2) || 0 },
    ].filter(x => x.amount > 0)
    drawStore[game].set(no, { no, date: it.date, red, blue, prizes })
    if (out.length < size) out.push({ no, date: it.date, red, blue })
  }
  return out
}

/** 解析"归档数据集"(terry 格式：升序、7位/5位期号、front/back、prizes数组)，填充缓存 */
function parseArchive(game: GameType, d: any, size: number): (SSQDraw | DLTDraw)[] {
  const arr: any[] = d?.data ?? []
  if (!arr.length) throw new Error('empty archive dataset')
  for (const it of arr) {
    const no = normalizeNo(String(it.issue))
    const prizes = (it.prizes ?? [])
      .map((p: any) => ({ level: LEVEL_NAMES[p.level] ?? `其他奖`, amount: Number(p.money) || 0 }))
      .filter((x: any) => x.amount > 0)
    const info: DrawInfo = game === 'ssq'
      ? { no, date: it.date, red: it.front.map(Number), blue: Number(it.back[0]), prizes }
      : { no, date: it.date, front: it.front.map(Number), back: it.back.map(Number), prizes }
    drawStore[game].set(no, info)
  }
  // 归档数据升序，取末尾 size 期并降序返回
  const tail = arr.slice(-size).reverse()
  return tail.map((it): SSQDraw | DLTDraw => {
    const no = normalizeNo(String(it.issue))
    return game === 'ssq'
      ? { no, date: it.date, red: it.front.map(Number), blue: Number(it.back[0]) }
      : { no, date: it.date, front: it.front.map(Number), back: it.back.map(Number) }
  })
}

/** 中彩网官方接口（无 CORS，浏览器通常失败，兜底用） */
async function fetchSSQLegacy(size = 30): Promise<SSQDraw[]> {
  const url = `https://www.cwl.gov.cn/cwl_admin/front/cwlkj/search/kjxx/findDrawNotice?name=ssq&pageNo=1&pageSize=${size}&systemType=PC&t=${Date.now()}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error('http ' + res.status)
  const d = await res.json()
  if (d.state !== 0 || !Array.isArray(d.result)) throw new Error('bad payload')
  return d.result.map((it: any) => ({
    no: it.code, date: it.date?.slice(0, 10),
    red: String(it.red).split(',').map(Number),
    blue: Number(it.blue),
  }))
}

/** 体彩官方接口（有 CORS，实时） */
async function fetchDLTOfficial(size = 30): Promise<DLTDraw[]> {
  const url = `https://webapi.sporttery.cn/gateway/lottery/getHistoryPageListV1.qry?gameNo=85&provinceId=0&pageSize=${size}&pageNo=1&isVerify=1&t=${Date.now()}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error('http ' + res.status)
  const d = await res.json()
  const list = d?.value?.list
  if (!Array.isArray(list)) throw new Error('bad payload')
  return list.map((it: any) => {
    const nums = String(it.lotteryDrawResult).split(/\s+/).map(Number)
    return {
      no: it.lotteryDrawNum, date: it.lotteryDrawTime,
      front: nums.slice(0, 5).sort((a: number, b: number) => a - b),
      back: nums.slice(5, 7).sort((a: number, b: number) => a - b),
    }
  })
}

/** 通用故障转移：依次尝试数据源，第一个成功的即返回 */
async function trySources<T>(sources: { name: string; load: () => Promise<T> }[]): Promise<{ data: T; source: string }> {
  const errors: string[] = []
  for (const s of sources) {
    try {
      const data = await s.load()
      if (data && (!Array.isArray(data) || data.length)) return { data, source: s.name }
      errors.push(`${s.name}:空数据`)
    } catch (e: any) {
      errors.push(`${s.name}:${e?.message ?? '失败'}`)
    }
  }
  throw new Error(errors.join(' | '))
}

/** 把 SourceDef 列表转成可尝试的加载器 */
function buildLoaders(game: GameType, sources: SourceDef[], size: number) {
  return sources.map(s => ({
    name: s.name,
    load: async () => {
      // 空 base = 官方接口
      if (!s.base) {
        const draws = game === 'dlt' ? await fetchDLTOfficial(size) : await fetchSSQLegacy(size)
        // 官方接口无奖金明细，登记空缓存
        for (const d of draws as any[]) {
          if (!drawStore[game].has(d.no)) {
            drawStore[game].set(d.no, game === 'ssq'
              ? { no: d.no, date: d.date, red: d.red, blue: d.blue, prizes: [] }
              : { no: d.no, date: d.date, front: d.front, back: d.back, prizes: [] })
          }
        }
        return draws
      }
      const res = await fetchWithTimeout(`${s.base}?t=${Date.now()}`)
      if (!res.ok) throw new Error('http ' + res.status)
      const json = await res.json()
      return s.kind === 'realtime' ? parseRealtime(game, json, size) : parseArchive(game, json, size)
    },
  }))
}

export interface LoadResult {
  data: HistoryData
  online: { ssq: boolean; dlt: boolean }
  message: string
}

/** 合并新数据到快照（按 no 去重、降期排序） */
function merge<T extends { no: string }>(old: T[], fresh: T[], size = 600): T[] {
  const map = new Map<string, T>()
  for (const x of fresh) map.set(x.no, x)
  for (const x of old) if (!map.has(x.no)) map.set(x.no, x)
  return [...map.values()].sort((a, b) => b.no.localeCompare(a.no)).slice(0, size)
}

/** 给整条加载链加总截止时间，避免多源串联时首屏“加载中”拖太久 */
function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('deadline exceeded')), ms)
    p.then(
      v => { clearTimeout(timer); resolve(v) },
      e => { clearTimeout(timer); reject(e) },
    )
  })
}

/** 顶层加载：多源故障转移，全部失败则回退内置快照 */
export async function loadHistory(): Promise<LoadResult> {
  const builtin = getBuiltin()
  const online = { ssq: false, dlt: false }
  const msgs: Record<GameType, string> = {
    ssq: `双色球内置数据${SNAPSHOT_DATE ? `(截至${SNAPSHOT_DATE})` : ''}`,
    dlt: `大乐透内置数据${SNAPSHOT_DATE ? `(截至${SNAPSHOT_DATE})` : ''}`,
  }
  let ssq = builtin.ssq
  let dlt = builtin.dlt

  const loadSSQ = async () => {
    // 双色球：实时数据集 → 归档数据集 → 官方接口
    const ssqLoaders = buildLoaders('ssq', SSQ_SOURCES, 30)
    ssqLoaders.push({ name: '中彩网', load: () => fetchSSQLegacy(30) })
    try {
      const r = await withDeadline(trySources(ssqLoaders), 12000)
      ssq = merge(builtin.ssq, r.data as SSQDraw[])
      online.ssq = true
      lastSource.ssq = r.source
      msgs.ssq = `双色球已更新(${r.source})`
    } catch { lastSource.ssq = '内置快照' }
  }

  const loadDLT = async () => {
    // 大乐透：官方接口 → 归档数据集
    try {
      const r = await withDeadline(trySources(buildLoaders('dlt', DLT_SOURCES, 30)), 12000)
      dlt = merge(builtin.dlt, r.data as DLTDraw[])
      online.dlt = true
      lastSource.dlt = r.source
      msgs.dlt = `大乐透已更新(${r.source})`
      // 官方接口无奖金明细，后台补拉数据集填充奖金缓存
      if (r.source === '体彩官方') {
        withDeadline(trySources(buildLoaders('dlt', DLT_SOURCES.slice(1), 30)), 12000).catch(() => {})
      }
    } catch { lastSource.dlt = '内置快照' }
  }

  // 两个彩种互不依赖，并行加载（最坏耗时取两者中较大者而非相加）
  await Promise.all([loadSSQ(), loadDLT()])

  return { data: { ...builtin, ssq, dlt }, online, message: [msgs.ssq, msgs.dlt].join(' · ') }
}

/** 并发预取两个彩种的数据集到缓存（一次加载，供批量比对复用） */
export async function prefetchDrawStore(): Promise<void> {
  await Promise.all([
    trySources(buildLoaders('ssq', SSQ_SOURCES, 30)).catch(() => null),
    trySources(buildLoaders('dlt', DLT_SOURCES.slice(1), 30)).catch(() => null),
  ])
}

/** 拉取某期完整开奖详情（含奖金），多源故障转移 */
export async function fetchDrawDetail(game: GameType, no: string): Promise<DrawInfo | null> {
  if (!drawStore[game].has(no)) {
    try {
      const sources = game === 'ssq' ? SSQ_SOURCES : DLT_SOURCES.slice(1)
      await trySources(buildLoaders(game, sources, 30))
    } catch { return null }
  }
  return drawStore[game].get(no) ?? null
}

/** 从本地快照构造开奖详情（离线比对用） */
export function detailFromSnapshot(game: GameType, no: string, data: HistoryData): DrawInfo | null {
  if (game === 'ssq') {
    const x = data.ssq.find(d => d.no === no)
    return x ? { no: x.no, date: x.date, red: x.red, blue: x.blue, prizes: [] } : null
  }
  const x = data.dlt.find(d => d.no === no)
  return x ? { no: x.no, date: x.date, front: x.front, back: x.back, prizes: [] } : null
}

/** 获取最近一次实际使用的数据源（供 UI 展示） */
export function getLastSource(game: GameType) { return lastSource[game] }

/** 查询开奖详情是否已缓存（避免重复网络请求） */
export function getDrawCached(game: GameType, no: string): DrawInfo | null {
  return drawStore[game].get(no) ?? null
}

/** 开奖星期：双色球 周二/四/日 = 2,4,0；大乐透 周一/三/六 = 1,3,6 */
const SSQ_DAYS = [0, 2, 4]
const DLT_DAYS = [1, 3, 6]
const DRAW_HOUR = 21
const DRAW_MIN = 15

/** 求 from（日期部分）之后的下一个开奖日，不含 from 当天 */
function nextDrawDay(from: Date, days: number[]): Date {
  const d = new Date(from)
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + 1)
  while (!days.includes(d.getDay())) d.setDate(d.getDate() + 1)
  return d
}

/**
 * 依据当前日期 + 开奖日历推算"当前在售/最近待开奖"期号。
 * 即使历史数据滞后（联网失败用旧快照），也按日期推算跨越的开奖期数，
 * 避免期号停在已开奖的旧期。
 */
export function currentIssue(game: GameType, data: HistoryData, now: Date = new Date()): { no: string; drawDate: Date; settled: boolean } {
  const list = game === 'ssq' ? data.ssq : data.dlt
  const latest = list[0]
  const days = game === 'ssq' ? SSQ_DAYS : DLT_DAYS
  if (!latest) return { no: '', drawDate: new Date(now), settled: false }

  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const drawMoment = new Date(now)
  drawMoment.setHours(DRAW_HOUR, DRAW_MIN, 0, 0)

  // 目标开奖日：今天是开奖日且未过开奖时刻 → 今天；否则下一个开奖日
  let target = new Date(today)
  if (!(days.includes(today.getDay()) && now < drawMoment)) {
    target = nextDrawDay(today, days)
  }

  // 从最新开奖日（不含）到目标开奖日（含）累计开奖期数
  const last = new Date(latest.date + 'T00:00:00')
  last.setHours(0, 0, 0, 0)
  let cursor = new Date(last)
  cursor.setDate(cursor.getDate() + 1)
  let span = 0
  let guard = 0
  while (cursor <= target && guard < 400) {
    if (days.includes(cursor.getDay())) span++
    cursor.setDate(cursor.getDate() + 1)
    guard++
  }
  const issueNum = parseInt(latest.no, 10) + Math.max(1, span)
  const no = String(issueNum).padStart(latest.no.length, '0')
  // target 只带日期（00:00），倒计时必须对齐到实际开奖时刻 21:15
  const drawDate = new Date(target)
  drawDate.setHours(DRAW_HOUR, DRAW_MIN, 0, 0)
  return { no, drawDate, settled: false }
}
