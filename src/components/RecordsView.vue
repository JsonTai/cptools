<script setup lang="ts">
import { computed, ref } from 'vue'
import type { StoredRecord } from '../lib/storage'

const props = defineProps<{
  records: StoredRecord[]
  gameFilter: 'all' | 'ssq' | 'dlt'
  checking: boolean
  online: { ssq: boolean; dlt: boolean }
}>()
const emit = defineEmits<{
  (e: 'update:gameFilter', v: 'all' | 'ssq' | 'dlt'): void
  (e: 'check'): void
  (e: 'delete', id: string): void
}>()

const filter = computed({
  get: () => props.gameFilter,
  set: v => { confirmDeleteId.value = null; emit('update:gameFilter', v) },
})

const filtered = computed(() => filter.value === 'all' ? props.records : props.records.filter(r => r.game === filter.value))

type Mine = { main: number[]; sub: number[]; mainColor: 'red' | 'front'; subColor: 'blue' | 'back' }
type Drawn = { main: number[]; sub: number[] }
type Row = StoredRecord & { _mine: Mine; _draw: Drawn | null }

// 旧记录只存了 drawNumbers 文本，这里兜底解析出开奖号码，保证升级后历史记录也能标记
function parseDrawNumbers(game: 'ssq' | 'dlt', text: string): Drawn | null {
  const pick = (s: string) => (s.match(/\d{1,2}/g) ?? []).map(Number)
  if (game === 'ssq') {
    const m = text.match(/红([\d\s]+?)蓝\s*(\d{1,2})/)
    if (m) return { main: pick(m[1]), sub: [Number(m[2])] }
  } else {
    const m = text.match(/前区([\d\s]+?)后区([\d\s]+)/)
    if (m) return { main: pick(m[1]), sub: pick(m[2]) }
  }
  return null
}

function drawNumsOf(r: StoredRecord): Drawn | null {
  const res = r.result
  if (!res) return null
  if (r.game === 'ssq') {
    if (res.drawRed && res.drawBlue != null) return { main: res.drawRed, sub: [res.drawBlue] }
  } else {
    if (res.drawFront && res.drawBack) return { main: res.drawFront, sub: res.drawBack }
  }
  return parseDrawNumbers(r.game, res.drawNumbers)
}

const rows = computed<Row[]>(() => filtered.value.map(r => ({
  ...r,
  _mine: numsOf(r),
  _draw: r.checked && r.result ? drawNumsOf(r) : null,
})))

function isHit(r: Row, n: number, kind: 'main' | 'sub') {
  if (!r._draw) return false
  return (kind === 'main' ? r._draw.main : r._draw.sub).includes(n)
}

function hitText(r: Row) {
  const res = r.result
  if (!res) return ''
  return r.game === 'ssq'
    ? `红球命中 ${res.redHit ?? 0}/6 · 蓝球${res.blueHit ? '命中' : '未中'}`
    : `前区命中 ${res.frontHit ?? 0}/5 · 后区命中 ${res.backHit ?? 0}/2`
}

// 统计汇总（随筛选联动）
const stats = computed(() => {
  const list = filtered.value
  const drawn = list.filter(r => r.checked && r.result)
  const won = drawn.filter(r => r.result?.won)
  const prize = won.reduce((sum, r) => sum + (r.result?.amount || 0) + (r.result?.addonAmount || 0), 0)
  return { total: list.length, drawn: drawn.length, won: won.length, prize }
})

// 删除二次确认
const confirmDeleteId = ref<string | null>(null)
function onDeleteClick(id: string) {
  if (confirmDeleteId.value === id) {
    emit('delete', id)
    confirmDeleteId.value = null
  } else {
    confirmDeleteId.value = id
  }
}
function cancelDelete() { confirmDeleteId.value = null }

// 导出记录到剪贴板
const exportTip = ref('')
async function exportRecords() {
  if (!props.records.length) return
  const lines = props.records.map(r => {
    const n = numsOf(r)
    const nums = [...n.main, '+', ...n.sub].map(x => String(x).padStart(2, '0')).join(' ')
    const status = r.result ? (r.result.won ? `${r.result.prizeName} ¥${(r.result.amount || 0) + (r.result.addonAmount || 0)}` : '未中奖') : '待开奖'
    return `${r.game === 'ssq' ? '双色球' : '大乐透'} 第${r.targetNo}期 | ${nums} | ${status} | ${dateText(r.createdAt)}`
  })
  const text = `幸运选号 · 选号记录（共${props.records.length}条）\n` + lines.join('\n')
  try {
    await navigator.clipboard.writeText(text)
    exportTip.value = '已复制到剪贴板'
  } catch {
    // 降级：用 textarea + execCommand
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    exportTip.value = ok ? '已复制到剪贴板' : '复制失败，请检查浏览器权限'
  }
  setTimeout(() => { exportTip.value = '' }, 2000)
}

function numsOf(r: StoredRecord) {
  return r.game === 'ssq' ? { main: r.red ?? [], sub: r.blue != null ? [r.blue] : [], mainColor: 'red' as const, subColor: 'blue' as const }
    : { main: r.front ?? [], sub: r.back ?? [], mainColor: 'front' as const, subColor: 'back' as const }
}
function dateText(ts: number) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}
function levelColor(level: number) {
  if (level === 0) return 'text-slate-400'
  if (level <= 2) return 'text-lottery-red'
  if (level <= 5) return 'text-orange-500'
  return 'text-lottery-blue'
}
</script>

<template>
  <div class="h-full overflow-y-auto no-scrollbar pb-24 fade-in">
    <!-- 过滤 + 刷新 -->
    <div class="mx-4 mt-4 flex items-center gap-2">
      <div class="flex-1 grid grid-cols-3 gap-1 bg-slate-200/60 p-1 rounded-xl">
        <button v-for="f in ([['all','全部'],['ssq','双色球'],['dlt','大乐透']] as const)" :key="f[0]"
          class="py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
          :class="filter === f[0] ? 'bg-white text-lottery-red shadow-sm' : 'text-slate-500'"
          @click="filter = f[0]">{{ f[1] }}</button>
      </div>
      <button class="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap flex items-center gap-1"
        :disabled="!records.length" @click="exportRecords">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>
        导出
      </button>
      <button class="px-3 py-2 rounded-xl bg-lottery-red text-white text-xs font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
        :disabled="checking" @click="emit('check')">{{ checking ? '查询中…' : '查开奖' }}</button>
    </div>
    <div v-if="exportTip" class="mx-4 mt-2 text-center text-xs text-emerald-600 fade-in">{{ exportTip }}</div>
    <!-- 统计汇总 -->
    <div v-if="filtered.length" class="mx-4 mt-3 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-700 text-white p-3.5 shadow-card">
      <div class="grid grid-cols-4 gap-1 text-center">
        <div>
          <div class="font-num text-lg font-bold">{{ stats.total }}</div>
          <div class="text-[10px] text-white/60 mt-0.5">总注数</div>
        </div>
        <div>
          <div class="font-num text-lg font-bold text-sky-300">{{ stats.drawn }}</div>
          <div class="text-[10px] text-white/60 mt-0.5">已开奖</div>
        </div>
        <div>
          <div class="font-num text-lg font-bold" :class="stats.won ? 'text-amber-300' : ''">{{ stats.won }}</div>
          <div class="text-[10px] text-white/60 mt-0.5">中奖注</div>
        </div>
        <div>
          <div class="font-num text-base font-bold mt-0.5" :class="stats.prize ? 'text-amber-300' : ''">{{ stats.prize ? '¥' + stats.prize.toLocaleString() : '—' }}</div>
          <div class="text-[10px] text-white/60 mt-0.5">累计奖金</div>
        </div>
      </div>
    </div>

    <div class="mx-4 mt-2 text-xs text-slate-400">
      {{ online.ssq || online.dlt ? '联网核对已开启' : '当前离线，使用内置开奖数据核对' }}
    </div>

    <!-- 空状态 -->
    <div v-if="!filtered.length" class="mx-4 mt-16 flex flex-col items-center text-slate-300">
      <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
      <div class="mt-4 text-sm">暂无选号记录</div>
      <div class="text-xs mt-1">去「选号」生成并保存一组号码</div>
    </div>

    <!-- 记录列表 -->
    <div v-else class="mx-4 mt-4 space-y-3">
      <div v-for="r in rows" :key="r.id" class="rounded-2xl bg-white p-4 shadow-card">
        <!-- 头部 -->
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-md text-xs font-medium" :class="r.game === 'ssq' ? 'bg-red-50 text-lottery-red' : 'bg-sky-50 text-lottery-blue'">
              {{ r.game === 'ssq' ? '双色球' : '大乐透' }}
            </span>
            <span class="text-xs text-slate-400">第 {{ r.targetNo }} 期</span>
            <span v-if="r.addon" class="text-xs px-1.5 py-0.5 rounded bg-amber-50 text-amber-600">追加</span>
          </div>
          <button v-if="confirmDeleteId !== r.id" class="text-slate-300 hover:text-lottery-red cursor-pointer p-1" aria-label="删除记录" @click="onDeleteClick(r.id)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
          </button>
          <span v-else class="text-xs text-slate-400">确认删除？</span>
        </div>
        <!-- 我的号码（开奖后逐球标记命中：金边 + 勾） -->
        <div class="flex flex-wrap items-center gap-1.5">
          <span v-if="r._draw" class="text-[10px] text-slate-400 w-7 shrink-0">我的</span>
          <span v-for="n in r._mine.main" :key="'m'+n" class="relative w-8 h-8 rounded-full flex items-center justify-center font-num font-bold text-xs text-white shadow-ball"
            :class="isHit(r, n, 'main') ? 'bg-gradient-to-b from-[#ffc266] to-[#ef6c00] ring-2 ring-amber-400 ring-offset-1' : 'bg-gradient-to-b from-[#ff6a6a] to-[#c62828]'">
            {{ String(n).padStart(2,'0') }}
            <span v-if="isHit(r, n, 'main')" class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-white text-[9px] font-bold leading-none flex items-center justify-center ring-1 ring-white">✓</span>
          </span>
          <span class="text-slate-300 mx-1">|</span>
          <span v-for="n in r._mine.sub" :key="'s'+n" class="relative w-8 h-8 rounded-full flex items-center justify-center font-num font-bold text-xs text-white shadow-ball"
            :class="isHit(r, n, 'sub') ? 'bg-gradient-to-b from-[#ffc266] to-[#ef6c00] ring-2 ring-amber-400 ring-offset-1' : 'bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1]'">
            {{ String(n).padStart(2,'0') }}
            <span v-if="isHit(r, n, 'sub')" class="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-white text-[9px] font-bold leading-none flex items-center justify-center ring-1 ring-white">✓</span>
          </span>
        </div>
        <!-- 开奖状态/结果 -->
        <div class="mt-3 pt-3 border-t border-slate-100">
          <div v-if="r.checked && r.result" class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold" :class="levelColor(r.result.level)">
                {{ r.result.won ? r.result.prizeName : '未中奖' }}
                <span v-if="r.result.won && r.result.amount > 0" class="ml-1 text-base font-num">¥{{ r.result.amount.toLocaleString() }}</span>
                <span v-else-if="r.result.won" class="ml-1 text-xs font-normal text-slate-400">浮动奖 · 以官方公告为准</span>
                <span v-if="r.result.addonAmount && r.result.addonAmount > 0" class="ml-1 text-xs text-amber-600">+追加 ¥{{ r.result.addonAmount.toLocaleString() }}</span>
              </div>
              <!-- 开奖号码逐球展示，命中的同样用金边呼应 -->
              <div v-if="r._draw" class="mt-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span class="text-[10px] text-slate-400 w-7 shrink-0">开奖</span>
                  <span v-for="n in r._draw.main" :key="'dm'+n" class="w-8 h-8 rounded-full flex items-center justify-center font-num font-bold text-xs text-white shadow-ball"
                    :class="isHit(r, n, 'main') ? 'bg-gradient-to-b from-[#ffc266] to-[#ef6c00] ring-2 ring-amber-400 ring-offset-1' : r.game === 'ssq' ? 'bg-gradient-to-b from-[#ff6a6a] to-[#c62828]' : 'bg-gradient-to-b from-[#ff8a80] to-[#d84315]'">{{ String(n).padStart(2,'0') }}</span>
                  <span class="text-slate-300 mx-1">|</span>
                  <span v-for="n in r._draw.sub" :key="'ds'+n" class="w-8 h-8 rounded-full flex items-center justify-center font-num font-bold text-xs text-white shadow-ball"
                    :class="isHit(r, n, 'sub') ? 'bg-gradient-to-b from-[#ffc266] to-[#ef6c00] ring-2 ring-amber-400 ring-offset-1' : 'bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1]'">{{ String(n).padStart(2,'0') }}</span>
                </div>
                <div class="text-[11px] text-slate-500 mt-1.5">{{ hitText(r) }} <span class="text-amber-600">· 金边为命中号码</span></div>
              </div>
              <div v-else class="text-xs text-slate-400 mt-1">{{ r.result.drawNumbers }}</div>
            </div>
            <span class="text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-500 shrink-0">已开奖</span>
          </div>
          <div v-else class="flex items-center justify-between">
            <div class="text-xs text-slate-400">{{ r.result ? '该期未查到开奖结果' : '等待开奖 · 开奖后可查询中奖情况' }}</div>
            <span class="text-xs px-2 py-1 rounded-md bg-amber-50 text-amber-600">待开奖</span>
          </div>
        </div>
        <div v-if="confirmDeleteId === r.id" class="mt-3 pt-3 border-t border-red-100 flex gap-2 fade-in">
          <button class="flex-1 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium cursor-pointer" @click="cancelDelete">取消</button>
          <button class="flex-1 py-2 rounded-lg bg-lottery-red text-white text-xs font-medium cursor-pointer" @click="onDeleteClick(r.id)">确认删除</button>
        </div>
        <div v-else class="text-xs text-slate-300 mt-2">保存于 {{ dateText(r.createdAt) }}</div>
      </div>
    </div>
  </div>
</template>
