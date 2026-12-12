import type { PickRecord, DrawInfo, WinResult, GameType } from '../types'

// 官方奖级规则（依据中彩网/中国体彩网游戏规则，2025版）
export const SSQ_RULES = [
  { level: 1, name: '一等奖', condition: '6+1', fixed: 0, floating: true },
  { level: 2, name: '二等奖', condition: '6+0', fixed: 0, floating: true },
  { level: 3, name: '三等奖', condition: '5+1', fixed: 3000 },
  { level: 4, name: '四等奖', condition: '5+0 / 4+1', fixed: 200 },
  { level: 5, name: '五等奖', condition: '4+0 / 3+1', fixed: 10 },
  { level: 6, name: '六等奖', condition: '2+1 / 1+1 / 0+1', fixed: 5 },
]

export const DLT_RULES = [
  { level: 1, name: '一等奖', condition: '5+2', fixed: 0, floating: true },
  { level: 2, name: '二等奖', condition: '5+1', fixed: 0, floating: true },
  { level: 3, name: '三等奖', condition: '5+0', fixed: 10000 },
  { level: 4, name: '四等奖', condition: '4+2', fixed: 3000 },
  { level: 5, name: '五等奖', condition: '4+1', fixed: 300 },
  { level: 6, name: '六等奖', condition: '3+2', fixed: 200 },
  { level: 7, name: '七等奖', condition: '4+0', fixed: 100 },
  { level: 8, name: '八等奖', condition: '3+1 / 2+2', fixed: 15 },
  { level: 9, name: '九等奖', condition: '3+0 / 2+1 / 1+2 / 0+2', fixed: 5 },
]

function fmtNums(nums: number[]) { return nums.map(n => String(n).padStart(2, '0')).join(' ') }

/** 双色球中奖判定：命中红球数 rh + 蓝球是否命中 bh */
export function judgeSSQ(rh: number, bh: boolean): { level: number; name: string } | null {
  if (rh === 6 && bh) return { level: 1, name: '一等奖' }
  if (rh === 6 && !bh) return { level: 2, name: '二等奖' }
  if (rh === 5 && bh) return { level: 3, name: '三等奖' }
  if ((rh === 5 && !bh) || (rh === 4 && bh)) return { level: 4, name: '四等奖' }
  if ((rh === 4 && !bh) || (rh === 3 && bh)) return { level: 5, name: '五等奖' }
  if (bh && rh <= 2) return { level: 6, name: '六等奖' }
  return null
}

/** 大乐透中奖判定：命中前区数 fh + 后区数 bh，每注只中最高奖级 */
export function judgeDLT(fh: number, bh: number): { level: number; name: string } | null {
  if (fh === 5 && bh === 2) return { level: 1, name: '一等奖' }
  if (fh === 5 && bh === 1) return { level: 2, name: '二等奖' }
  if (fh === 5 && bh === 0) return { level: 3, name: '三等奖' }
  if (fh === 4 && bh === 2) return { level: 4, name: '四等奖' }
  if (fh === 4 && bh === 1) return { level: 5, name: '五等奖' }
  if (fh === 3 && bh === 2) return { level: 6, name: '六等奖' }
  if (fh === 4 && bh === 0) return { level: 7, name: '七等奖' }
  if ((fh === 3 && bh === 1) || (fh === 2 && bh === 2)) return { level: 8, name: '八等奖' }
  if ((fh === 3 && bh === 0) || (fh === 2 && bh === 1) || (fh === 1 && bh === 2) || (fh === 0 && bh === 2)) return { level: 9, name: '九等奖' }
  return null
}

/** 从开奖详情中取某奖级的单注奖金；找不到则回退固定奖金 */
function prizeAmount(draw: DrawInfo, level: number, game: GameType, isAddon = false): number {
  const nameMap = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖', '七等奖', '八等奖', '九等奖']
  const key = isAddon ? nameMap[level] + '(追加)' : nameMap[level]
  const p = draw.prizes?.find(x => x.level === key)
  if (p && p.amount > 0) return p.amount
  if (isAddon) {
    const base = draw.prizes?.find(x => x.level === nameMap[level])?.amount
    if (base && base > 0) return Math.round(base * 0.8)
  }
  const rules = game === 'ssq' ? SSQ_RULES : DLT_RULES
  return rules.find(r => r.level === level)?.fixed ?? 0
}

/** 比对一条选号记录与开奖信息 */
export function checkWin(record: PickRecord, draw: DrawInfo): WinResult {
  const game = record.game
  let result: WinResult
  if (game === 'ssq') {
    const red = record.red ?? []
    const rh = red.filter(n => (draw.red ?? []).includes(n)).length
    const bh = draw.blue != null && record.blue === draw.blue
    const j = judgeSSQ(rh, bh)
    result = {
      won: !!j,
      prizeName: j?.name ?? '未中奖',
      level: j?.level ?? 0,
      amount: j ? prizeAmount(draw, j.level, 'ssq') : 0,
      redHit: rh, blueHit: bh ? 1 : 0,
      drawNumbers: `红 ${fmtNums(draw.red ?? [])} 蓝 ${String(draw.blue).padStart(2, '0')}`,
      drawRed: draw.red ?? [], drawBlue: draw.blue,
    }
  } else {
    const fh = (record.front ?? []).filter(n => (draw.front ?? []).includes(n)).length
    const bh = (record.back ?? []).filter(n => (draw.back ?? []).includes(n)).length
    const j = judgeDLT(fh, bh)
    let amount = j ? prizeAmount(draw, j.level, 'dlt') : 0
    let addonAmount = 0
    if (j && record.addon && (j.level === 1 || j.level === 2)) {
      addonAmount = prizeAmount(draw, j.level, 'dlt', true)
    }
    result = {
      won: !!j,
      prizeName: j?.name ?? '未中奖',
      level: j?.level ?? 0,
      amount,
      addonAmount,
      frontHit: fh, backHit: bh,
      drawNumbers: `前区 ${fmtNums(draw.front ?? [])} 后区 ${fmtNums(draw.back ?? [])}`,
      drawFront: draw.front ?? [], drawBack: draw.back ?? [],
    }
  }
  return result
}

export function prizeRuleList(game: GameType) {
  return game === 'ssq' ? SSQ_RULES : DLT_RULES
}
