import type { PickRecord, WinResult } from '../types'

const KEY = 'lucky-pick-records-v1'
const SHOWN_KEY = 'lucky-pick-shown-wins-v1'

export interface StoredRecord extends PickRecord {
  id: string
  createdAt: number
  checked?: boolean
  result?: WinResult | null
}

export function loadRecords(): StoredRecord[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch { return [] }
}

export function saveRecords(records: StoredRecord[]) {
  try { localStorage.setItem(KEY, JSON.stringify(records)) } catch {}
}

export function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

/** 已弹过中奖弹窗的记录 ID 集合 */
export function loadShownWins(): Set<string> {
  try {
    const raw = localStorage.getItem(SHOWN_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(arr) ? arr : [])
  } catch { return new Set() }
}

/** 标记某记录的中奖弹窗已弹过 */
export function markWinShown(id: string) {
  const set = loadShownWins()
  set.add(id)
  try { localStorage.setItem(SHOWN_KEY, JSON.stringify([...set])) } catch {}
}

/** 检查并标记（原子性：返回是否首次） */
export function claimWinShown(id: string): boolean {
  const set = loadShownWins()
  if (set.has(id)) return false
  set.add(id)
  try { localStorage.setItem(SHOWN_KEY, JSON.stringify([...set])) } catch {}
  return true
}
