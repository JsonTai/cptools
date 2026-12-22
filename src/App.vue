<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { GameType, HistoryData } from './types'
import { getBuiltin, loadHistory, currentIssue, detailFromSnapshot, prefetchDrawStore, getDrawCached } from './lib/datasource'
import { analyzeSSQ, analyzeDLT } from './lib/analysis'
import { checkWin } from './lib/prize'
import { localDateKey } from './lib/model'
import { loadRecords, saveRecords, genId, claimWinShown, loadShownWins, type StoredRecord } from './lib/storage'
import PickerView from './components/PickerView.vue'
import AnalysisView from './components/AnalysisView.vue'
import RecordsView from './components/RecordsView.vue'
import RulesView from './components/RulesView.vue'
import WinCelebration from './components/WinCelebration.vue'
import type { SavePayload } from './components/PickerView.vue'
import type { WinResult } from './types'

const game = ref<GameType>('ssq')
const tab = ref(0)
const gameFilter = ref<'all' | 'ssq' | 'dlt'>('all')
const history = ref<HistoryData>(getBuiltin())
const online = ref({ ssq: false, dlt: false })
const loadMsg = ref('加载中…')
const records = ref<StoredRecord[]>(loadRecords())
const checking = ref(false)
const refreshing = ref(false)

// 中奖弹窗
const winPopup = ref<{
  visible: boolean
  recordId: string
  game: GameType
  issueNo: string
  result: WinResult
  mainNums: number[]
  subNums: number[]
} | null>(null)

const tabs = [
  { key: 'pick', label: '选号' },
  { key: 'analysis', label: '分析' },
  { key: 'records', label: '记录' },
  { key: 'rules', label: '规则' },
]

// 分钟级时钟：开奖时刻/跨天时 issue 能自动重算，倒计时到点后自动切到下一期
const nowMinuteTick = computed(() => Math.floor(nowTick.value / 60000) * 60000)
const issue = computed(() => currentIssue(game.value, history.value, new Date(nowMinuteTick.value)))
const drawDateText = computed(() => {
  const d = issue.value.drawDate
  const w = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
  return `${d.getMonth() + 1}月${d.getDate()}日 周${w}`
})
// 开奖倒计时
const nowTick = ref(Date.now())
let tickTimer: ReturnType<typeof setInterval> | null = null
/** 本地日期（每日推荐的确定性种子；跨天自动更新） */
const todayKey = computed(() => localDateKey(new Date(nowTick.value)))
const dailyAdded = computed<Record<GameType, boolean>>(() => ({
  ssq: records.value.some(r => r.source === 'daily' && r.game === 'ssq' && r.dailyDate === todayKey.value),
  dlt: records.value.some(r => r.source === 'daily' && r.game === 'dlt' && r.dailyDate === todayKey.value),
}))
const countdownText = computed(() => {
  const diff = issue.value.drawDate.getTime() - nowTick.value
  if (diff <= 0) return '即将开奖'
  const mins = Math.floor(diff / 60000)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  if (d > 0) return `${d}天${h}小时`
  if (h > 0) return `${h}小时${m}分`
  return `${m}分钟`
})
const analysis = computed(() => game.value === 'ssq'
  ? analyzeSSQ(history.value.ssq as any)
  : analyzeDLT(history.value.dlt as any))

watch(records, () => saveRecords(records.value), { deep: true })

async function refreshData(showToast = false) {
  if (refreshing.value) return
  refreshing.value = true
  try {
    const res = await loadHistory()
    history.value = res.data
    online.value = res.online
    loadMsg.value = (showToast ? '已更新 · ' : '') + res.message
    await checkAll()
    checkWinPopup()
  } finally {
    refreshing.value = false
  }
}

function init() { return refreshData() }

async function checkAll() {
  checking.value = true
  try {
    // 先用手头已有数据（联网历史 / 缓存 / 内置快照）立即判奖，离线也可即时出结果
    applyCheckResults()
    // 联网预取（最多等 4 秒）补全最新开奖明细，再核对一次
    await Promise.race([prefetchDrawStore(), new Promise(res => setTimeout(res, 4000))])
    applyCheckResults()
  } finally {
    checking.value = false
  }
}

/** 按当前历史与缓存判定所有记录的中奖结果 */
function applyCheckResults() {
  for (const r of records.value) {
    const list = r.game === 'ssq' ? history.value.ssq : history.value.dlt
    const drawn = list.find(d => d.no === r.targetNo)
    if (!drawn) { r.checked = false; r.result = null; continue }
    const detail = getDrawCached(r.game, r.targetNo) ?? detailFromSnapshot(r.game, r.targetNo, history.value)
    if (!detail) continue
    r.result = checkWin(r, detail)
    r.checked = true
  }
  records.value = [...records.value]
}

/** 待弹的中奖记录队列（每条只弹一次） */
const winQueue = ref<StoredRecord[]>([])

/** 扫描所有中奖且未弹过的记录，加入队列并弹出第一条 */
function checkWinPopup() {
  const shown = loadShownWins()
  const winners = records.value.filter(r =>
    r.checked && r.result?.won && !shown.has(r.id)
  )
  if (!winners.length) return
  // 合并新记录到队列（去重）
  const queuedIds = new Set(winQueue.value.map(r => r.id))
  for (const r of winners) if (!queuedIds.has(r.id)) winQueue.value.push(r)
  if (!winPopup.value) popNextWin()
}

/** 弹出队列下一条中奖弹窗（延迟1秒避免突兀） */
function popNextWin() {
  const next = winQueue.value.shift()
  if (!next) return
  // 从开奖数据中取中奖号码用于展示
  const drawn = next.game === 'ssq'
    ? history.value.ssq.find(d => d.no === next.targetNo)
    : history.value.dlt.find(d => d.no === next.targetNo)
  const mainNums = drawn ? ('red' in drawn ? drawn.red : drawn.front) : (next.game === 'ssq' ? next.red ?? [] : next.front ?? [])
  const subNums = drawn ? ('blue' in drawn ? [drawn.blue] : drawn.back) : (next.game === 'ssq' ? (next.blue != null ? [next.blue] : []) : next.back ?? [])
  setTimeout(() => {
    winPopup.value = {
      visible: true,
      recordId: next.id,
      game: next.game,
      issueNo: next.targetNo,
      result: next.result!,
      mainNums,
      subNums,
    }
  }, winPopup.value === null ? 1000 : 300)
}

/** 关闭中奖弹窗：标记已弹，继续弹队列下一条 */
function closeWinPopup() {
  if (winPopup.value) claimWinShown(winPopup.value.recordId)
  winPopup.value = null
  if (winQueue.value.length) popNextWin()
}

function savePick(p: SavePayload) {
  // 用本地日期，避免 toISOString() 的 UTC 偏移导致记录日期错一天
  const dd = issue.value.drawDate
  const targetDate = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}-${String(dd.getDate()).padStart(2, '0')}`
  const rec: StoredRecord = {
    id: genId(),
    game: game.value,
    targetNo: issue.value.no,
    targetDate,
    createdAt: Date.now(),
    addon: game.value === 'dlt' ? p.addon : false,
    source: 'generated',
    checked: false,
    result: null,
  }
  if (game.value === 'ssq') { rec.red = p.main; rec.blue = p.sub[0] }
  else { rec.front = p.main; rec.back = p.sub }
  records.value.unshift(rec)
  tab.value = 2
  gameFilter.value = game.value
}

/** 将每日推荐加入记录（按目标彩种的当前在售期号） */
function saveDaily(p: { game: GameType; main: number[]; sub: number[] }) {
  if (dailyAdded.value[p.game]) return
  const g = p.game
  const iss = currentIssue(g, history.value)
  const dd = iss.drawDate
  const targetDate = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}-${String(dd.getDate()).padStart(2, '0')}`
  const rec: StoredRecord = {
    id: genId(),
    game: g,
    targetNo: iss.no,
    targetDate,
    createdAt: Date.now(),
    addon: false,
    source: 'daily',
    dailyDate: todayKey.value,
    checked: false,
    result: null,
  }
  if (g === 'ssq') { rec.red = [...p.main]; rec.blue = p.sub[0] }
  else { rec.front = [...p.main]; rec.back = [...p.sub] }
  records.value.unshift(rec)
}

function deleteRec(id: string) {
  records.value = records.value.filter(r => r.id !== id)
}

/** 保存算奖结果为选号记录（已开奖期，直接带判奖结果） */
function saveCalcRecord(p: { game: GameType; issueNo: string; date: string; main: number[]; sub: number[]; addon?: boolean; result: WinResult }) {
  const rec: StoredRecord = {
    id: genId(),
    game: p.game,
    targetNo: p.issueNo,
    targetDate: p.date,
    createdAt: Date.now(),
    addon: p.game === 'dlt' ? !!p.addon : false,
    source: 'manual',
    checked: true,
    result: p.result,
  }
  if (p.game === 'ssq') { rec.red = p.main; rec.blue = p.sub[0] }
  else { rec.front = p.main; rec.back = p.sub }
  records.value.unshift(rec)
  tab.value = 2
  gameFilter.value = p.game
}

function switchGame(g: GameType) {
  if (game.value === g) return
  game.value = g
  // 保持在当前页签；仅在记录页时同步筛选器，避免看不到新彩种记录
  if (tab.value === 2) gameFilter.value = g
}

// 到开奖时刻/跨天时（同一彩种下期号推进），后台自动刷新最新开奖结果
watch([() => game.value, () => issue.value.no], ([g, no], [prevG, prevNo]) => {
  if (prevG === g && prevNo && no && prevNo !== no) refreshData()
})

/** 回到前台时校准时间并刷新数据（后台挂起期间可能已开奖） */
function onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    nowTick.value = Date.now()
    refreshData()
  }
}

onMounted(() => {
  // Android 壳返回键：非选号页先切回选号页，返回 true 表示已处理
  ;(window as any).__nativeBack = () => {
    if (tab.value !== 0) {
      tab.value = 0
      return true
    }
    return false
  }
  document.addEventListener('visibilitychange', onVisibilityChange)
  init()
  tickTimer = setInterval(() => { nowTick.value = Date.now() }, 1000)
})
onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (tickTimer) clearInterval(tickTimer)
})
</script>

<template>
  <div class="h-[100dvh] flex flex-col overflow-hidden">
    <!-- 顶部栏（固定） -->
    <header class="flex-shrink-0 z-30 bg-lottery-redDark text-white shadow-md">
      <div class="px-4 pt-2 pb-1.5 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-white"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/></svg>
          <div>
            <div class="font-bold text-sm leading-tight">幸运选号</div>
            <div class="text-[10px] text-white/60">双色球 · 大乐透 智能选号助手</div>
          </div>
        </div>
        <div class="flex items-center gap-2.5">
          <span class="w-2 h-2 rounded-full shadow-sm" :class="online.ssq || online.dlt ? 'bg-emerald-400' : 'bg-amber-400'"></span>
          <button type="button" class="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center cursor-pointer active:bg-white/30 transition-colors disabled:opacity-60" :disabled="refreshing" aria-label="更新开奖数据" @click="refreshData(true)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" :class="refreshing ? 'animate-spin' : ''"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/></svg>
          </button>
        </div>
      </div>
      <div class="px-4 pb-2 flex gap-2">
        <button v-for="g in ([['ssq','双色球'],['dlt','大乐透']] as const)" :key="g[0]"
          class="flex-1 py-1.5 rounded-lg text-sm font-semibold cursor-pointer transition-colors duration-200"
          :class="game === g[0] ? 'bg-white text-lottery-redDark shadow' : 'bg-white/15 text-white/85'"
          @click="switchGame(g[0])">{{ g[1] }}</button>
      </div>
      <div v-if="loadMsg" class="px-4 pb-1.5 text-center text-[10px] text-white/50">{{ loadMsg }}</div>
    </header>

    <!-- 内容区（顶部与底部固定，各页面自行管理滚动） -->
    <main class="flex-1 min-h-0">
      <PickerView v-if="tab === 0" :game="game" :analysis="analysis" :current-no="issue.no" :draw-date-text="drawDateText" :countdown="countdownText" :today-key="todayKey" :daily-added="dailyAdded" @save="savePick" @save-daily="saveDaily" />
      <AnalysisView v-else-if="tab === 1" :game="game" :analysis="analysis" :history="history" />
      <RecordsView v-else-if="tab === 2" :records="records" v-model:game-filter="gameFilter" :checking="checking" :online="online" @check="checkAll" @delete="deleteRec" />
      <RulesView v-else :game="game" :history="history" @save-record="saveCalcRecord" />
    </main>

    <!-- 底部导航（固定） -->
    <nav class="flex-shrink-0 bg-white border-t border-slate-200 flex z-30 shadow-[0_-2px_12px_rgba(0,0,0,0.05)]" style="padding-bottom: var(--safe-bottom)">
      <button v-for="(t, i) in tabs" :key="t.key"
        class="flex-1 py-2 flex flex-col items-center gap-0.5 cursor-pointer transition-colors"
        :class="tab === i ? 'text-lottery-red' : 'text-slate-400'"
        @click="tab = i">
        <svg v-if="i === 0" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="8" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="8" r="1" fill="currentColor"/><circle cx="16" cy="14" r="1" fill="currentColor"/><circle cx="9" cy="16" r="1" fill="currentColor"/></svg>
        <svg v-else-if="i === 1" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>
        <svg v-else-if="i === 2" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
        <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/></svg>
        <span class="text-[11px] font-medium">{{ t.label }}</span>
      </button>
    </nav>

    <!-- 中奖庆祝弹窗 -->
    <WinCelebration
      v-if="winPopup"
      :visible="winPopup.visible"
      :game="winPopup.game"
      :issue-no="winPopup.issueNo"
      :result="winPopup.result"
      :main-nums="winPopup.mainNums"
      :sub-nums="winPopup.subNums"
      @close="closeWinPopup"
    />
  </div>
</template>
