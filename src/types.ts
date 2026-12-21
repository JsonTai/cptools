export type GameType = 'ssq' | 'dlt'

export interface SSQDraw {
  no: string
  date: string
  red: number[]
  blue: number
}

export interface DLTDraw {
  no: string
  date: string
  front: number[]
  back: number[]
}

export interface HistoryData {
  updatedAt: string
  ssq: SSQDraw[]
  dlt: DLTDraw[]
}

// 选号记录
export interface PickRecord {
  id: string
  game: GameType
  red?: number[]; blue?: number        // 双色球
  front?: number[]; back?: number[]    // 大乐透
  targetNo: string       // 关联期号
  targetDate: string   // 预计开奖日期
  createdAt: number
  note?: string
  // 比对结果（缓存）
  checked?: boolean
  result?: WinResult | null
  addon?: boolean  // 大乐透是否追加
  source: 'generated' | 'manual' | 'daily'
  /** 每日推荐来源日期（YYYY-MM-DD），仅 source=daily 时存在 */
  dailyDate?: string
}

export interface PrizeRule {
  name: string
  level: number
  condition: string
  fixed?: number
  floating?: boolean
}

export interface WinResult {
  won: boolean
  prizeName: string
  level: number
  amount: number       // 单注奖金（浮动奖为开奖详情实际金额，固定奖为固定值）
  addonAmount?: number // 追加奖金（仅大乐透浮动奖）
  redHit?: number
  blueHit?: number
  frontHit?: number
  backHit?: number
  drawNumbers: string
  // 开奖号码明细（用于逐球标记命中；旧记录由 drawNumbers 解析兜底）
  drawRed?: number[]
  drawBlue?: number
  drawFront?: number[]
  drawBack?: number[]
}

export interface DrawInfo {
  no: string
  date: string
  red?: number[]
  blue?: number
  front?: number[]
  back?: number[]
  prizes?: { level: string; amount: number; addonAmount?: number }[]
}
