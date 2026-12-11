<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GameType, HistoryData, SSQDraw, DLTDraw } from '../types'
import { backtest } from '../lib/analysis'
import type { AnalysisResult, BacktestRow } from '../lib/analysis'

const props = defineProps<{ game: GameType; analysis: AnalysisResult | null; history: HistoryData }>()
const tab = ref<'draws' | 'hot' | 'missing' | 'structure' | 'backtest'>('draws')
const showCount = ref(15)

// 当前彩种的开奖记录
const drawList = computed<(SSQDraw | DLTDraw)[]>(() => props.game === 'ssq' ? props.history.ssq : props.history.dlt)
const latestDraw = computed(() => drawList.value[0] ?? null)
const historyDraws = computed(() => drawList.value.slice(1, 1 + showCount.value))

function mainNums(d: SSQDraw | DLTDraw): number[] {
  return 'red' in d ? d.red : d.front
}
function subNums(d: SSQDraw | DLTDraw): number[] {
  return 'blue' in d ? [d.blue] : d.back
}
function mainColor() { return 'bg-gradient-to-b from-[#ff6a6a] to-[#c62828]' }
function subColor() { return 'bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1]' }
function weekday(date: string) {
  const d = new Date(date + 'T00:00:00')
  return ['日', '一', '二', '三', '四', '五', '六'][d.getDay()]
}

const maxCount = computed(() => Math.max(...(props.analysis?.stats.map(s => s.count) ?? [1])))
const topHot = computed(() => [...(props.analysis?.stats ?? [])].sort((a, b) => b.count - a.count).slice(0, 10))
const topMissing = computed(() => [...(props.analysis?.stats ?? [])].sort((a, b) => b.missing - a.missing).slice(0, 10))
const a = computed(() => props.analysis)
const sumPoints = computed(() => {
  const trend = a.value?.sumTrend ?? []
  return trend.map((p, i) => `${(i / (trend.length - 1 || 1)) * 320},${85 - (p.sum / 180) * 75}`).join(' ')
})

function pctCls(pct: number) {
  return pct >= 45 ? 'bg-lottery-red' : pct >= 30 ? 'bg-orange-400' : 'bg-sky-500'
}

// 策略回测（切换彩种时自动重算）
const backtestRows = computed<BacktestRow[]>(() => {
  const draws = drawList.value.map(d => ({ main: mainNums(d), no: d.no }))
  const maxNum = props.game === 'ssq' ? 33 : 35
  const mainCount = props.game === 'ssq' ? 6 : 5
  return backtest(props.game, draws, maxNum, mainCount)
})
const backtestBest = computed(() => {
  const rows = backtestRows.value
  if (!rows.length) return null
  return [...rows].sort((a, b) => b.avgHit - a.avgHit)[0]
})
</script>

<template>
  <div class="h-full overflow-y-auto no-scrollbar pb-24 fade-in">
    <!-- 子标签：开奖记录置首 -->
    <div class="mx-4 mt-4 grid grid-cols-5 gap-1 bg-slate-200/60 p-1 rounded-xl">
      <button v-for="t in ([['draws','开奖'],['hot','冷热号'],['missing','遗漏'],['structure','走势'],['backtest','回测']] as const)" :key="t[0]"
        class="py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors"
        :class="tab === t[0] ? 'bg-white text-lottery-red shadow-sm' : 'text-slate-500'"
        @click="tab = t[0]">{{ t[1] }}</button>
    </div>

    <!-- ========== 开奖记录 ========== -->
    <div v-if="tab === 'draws'" class="mx-4 mt-4 space-y-4">
      <!-- 最新开奖信息（置顶） -->
      <div v-if="latestDraw" class="rounded-2xl bg-gradient-to-br from-lottery-redDark to-red-700 text-white p-5 shadow-card">
        <div class="flex items-center justify-between mb-1">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/20">最新开奖</span>
            <span class="font-num text-lg font-bold">第 {{ latestDraw.no }} 期</span>
          </div>
          <span class="text-xs text-white/75">{{ latestDraw.date }} 周{{ weekday(latestDraw.date) }}</span>
        </div>
        <div class="mt-4">
          <div class="text-xs text-white/70 mb-2">{{ game === 'ssq' ? '红球' : '前区' }}</div>
          <div class="flex flex-wrap gap-2">
            <span v-for="n in mainNums(latestDraw)" :key="'lm'+n"
              class="w-10 h-10 rounded-full flex items-center justify-center font-num font-bold text-sm text-white shadow-ball bg-white/15 backdrop-blur border border-white/30">{{ String(n).padStart(2,'0') }}</span>
          </div>
        </div>
        <div class="mt-3">
          <div class="text-xs text-white/70 mb-2">{{ game === 'ssq' ? '蓝球' : '后区' }}</div>
          <div class="flex flex-wrap gap-2">
            <span v-for="n in subNums(latestDraw)" :key="'ls'+n"
              class="w-10 h-10 rounded-full flex items-center justify-center font-num font-bold text-sm text-white shadow-ball bg-sky-500/80 border border-white/30">{{ String(n).padStart(2,'0') }}</span>
          </div>
        </div>
      </div>

      <!-- 历史开奖记录 -->
      <div class="rounded-2xl bg-white shadow-card overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div class="text-sm font-semibold text-lottery-ink">历史开奖记录</div>
          <div class="text-xs text-slate-400">近 {{ historyDraws.length }} 期</div>
        </div>
        <div v-for="d in historyDraws" :key="d.no" class="px-4 py-3 border-b border-slate-50 last:border-b-0">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs text-slate-500">第 <span class="font-num font-semibold text-slate-700">{{ d.no }}</span> 期</span>
            <span class="text-[11px] text-slate-400">{{ d.date }} 周{{ weekday(d.date) }}</span>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span v-for="n in mainNums(d)" :key="'hm'+n"
              class="w-7 h-7 rounded-full flex items-center justify-center font-num font-bold text-[11px] text-white shadow-ball" :class="mainColor()">{{ String(n).padStart(2,'0') }}</span>
            <span class="text-slate-300 mx-0.5 text-xs">|</span>
            <span v-for="n in subNums(d)" :key="'hs'+n"
              class="w-7 h-7 rounded-full flex items-center justify-center font-num font-bold text-[11px] text-white shadow-ball" :class="subColor()">{{ String(n).padStart(2,'0') }}</span>
          </div>
        </div>
        <button v-if="showCount < drawList.length - 1" class="w-full py-3 text-xs text-lottery-red font-medium cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors"
          @click="showCount += 15">加载更多</button>
      </div>
    </div>

    <template v-else>
      <!-- 概览卡片（回测页不显示） -->
      <div v-if="a && tab !== 'backtest'" class="mx-4 mt-4 grid grid-cols-3 gap-3">
        <div class="bg-white rounded-2xl p-3 shadow-card text-center">
          <div class="font-num text-2xl font-bold text-lottery-red">{{ a.periods }}</div>
          <div class="text-xs text-slate-400 mt-1">分析期数</div>
        </div>
        <div class="bg-white rounded-2xl p-3 shadow-card text-center">
          <div class="font-num text-2xl font-bold text-lottery-blue">{{ a.avgSum }}</div>
          <div class="text-xs text-slate-400 mt-1">平均和值</div>
        </div>
        <div class="bg-white rounded-2xl p-3 shadow-card text-center">
          <div class="font-num text-2xl font-bold text-lottery-gold">{{ a.hotNums.length }}</div>
          <div class="text-xs text-slate-400 mt-1">热号数量</div>
        </div>
      </div>

      <!-- 冷热号 -->
      <div v-if="tab === 'hot' && a" class="mx-4 mt-4 rounded-2xl bg-white p-4 shadow-card">
        <div class="text-sm font-semibold mb-1">号码频率 TOP 10</div>
        <div class="text-xs text-slate-400 mb-4">基于近 {{ a.periods }} 期红/前区号码出现次数</div>
        <div v-for="s in topHot" :key="s.num" class="flex items-center gap-3 mb-2.5">
          <span class="w-8 text-center font-num font-bold text-sm" :class="s.hot ? 'text-lottery-red' : 'text-slate-500'">{{ String(s.num).padStart(2,'0') }}</span>
          <div class="flex-1 h-5 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full rounded-full transition-all duration-500" :class="s.hot ? 'bg-gradient-to-r from-[#ff8a8a] to-lottery-red' : 'bg-slate-400'"
              :style="{ width: (s.count / maxCount * 100) + '%' }"></div>
          </div>
          <span class="w-14 text-right text-xs text-slate-500 tabular-nums">{{ s.count }}次 · {{ s.freq }}%</span>
        </div>
        <div class="mt-5 pt-4 border-t border-slate-100">
          <div class="text-xs text-slate-500 mb-2 flex items-center gap-1"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#e53935" stroke-width="2"><path d="M12 2s4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 1-3s3 2 3 5"/></svg>热号</div>
          <div class="flex flex-wrap gap-2">
            <span v-for="n in a.hotNums" :key="n" class="w-8 h-8 rounded-full bg-red-50 text-lottery-red font-num font-bold text-sm flex items-center justify-center border border-red-200">{{ String(n).padStart(2,'0') }}</span>
          </div>
          <div class="text-xs text-slate-500 mb-2 mt-4 flex items-center gap-1"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1e63d3" stroke-width="2"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19"/></svg>冷号</div>
          <div class="flex flex-wrap gap-2">
            <span v-for="n in a.coldNums" :key="n" class="w-8 h-8 rounded-full bg-sky-50 text-lottery-blue font-num font-bold text-sm flex items-center justify-center border border-sky-200">{{ String(n).padStart(2,'0') }}</span>
          </div>
        </div>
      </div>

      <!-- 遗漏值 -->
      <div v-if="tab === 'missing' && a" class="mx-4 mt-4 rounded-2xl bg-white p-4 shadow-card">
        <div class="text-sm font-semibold mb-1">当前遗漏 TOP 10</div>
        <div class="text-xs text-slate-400 mb-4">距上次出现的期数，遗漏越大越"冷"</div>
        <div v-for="s in topMissing" :key="s.num" class="flex items-center gap-3 mb-3">
          <span class="w-8 text-center font-num font-bold text-sm text-slate-700">{{ String(s.num).padStart(2,'0') }}</span>
          <div class="flex-1">
            <div class="h-4 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500" :style="{ width: Math.min(100, s.missing / a.periods * 400) + '%' }"></div>
            </div>
          </div>
          <span class="w-20 text-right text-xs text-slate-500 tabular-nums">漏 {{ s.missing }} 期</span>
        </div>
      </div>

      <!-- 走势结构 -->
      <div v-if="tab === 'structure' && a" class="mx-4 mt-4 space-y-4">
        <div class="rounded-2xl bg-white p-4 shadow-card">
          <div class="text-sm font-semibold mb-3">奇偶比例（历史均值）</div>
          <div class="flex h-7 rounded-lg overflow-hidden">
            <div class="bg-lottery-red flex items-center justify-center text-white text-xs font-bold" :style="{ width: a.oddEven.odd + '%' }">奇 {{ a.oddEven.odd }}%</div>
            <div class="bg-slate-400 flex items-center justify-center text-white text-xs font-bold" :style="{ width: a.oddEven.even + '%' }">偶 {{ a.oddEven.even }}%</div>
          </div>
          <div class="text-xs text-slate-400 mt-2">平均每期奇数 {{ a.oddEven.avgOdd }} 个</div>
        </div>
        <div class="rounded-2xl bg-white p-4 shadow-card">
          <div class="text-sm font-semibold mb-3">大小比例（历史均值）</div>
          <div class="flex h-7 rounded-lg overflow-hidden">
            <div class="bg-lottery-blue flex items-center justify-center text-white text-xs font-bold" :style="{ width: a.bigSmall.big + '%' }">大 {{ a.bigSmall.big }}%</div>
            <div class="bg-slate-300 flex items-center justify-center text-slate-600 text-xs font-bold" :style="{ width: a.bigSmall.small + '%' }">小 {{ a.bigSmall.small }}%</div>
          </div>
          <div class="text-xs text-slate-400 mt-2">平均每期大号 {{ a.bigSmall.avgBig }} 个</div>
        </div>
        <div class="rounded-2xl bg-white p-4 shadow-card">
          <div class="text-sm font-semibold mb-3">区间分布</div>
          <div v-for="z in a.zones" :key="z.name" class="flex items-center gap-3 mb-2.5">
            <span class="w-24 text-xs text-slate-600">{{ z.name }}</span>
            <div class="flex-1 h-4 bg-slate-100 rounded-full overflow-hidden">
              <div class="h-full rounded-full transition-all duration-500" :class="pctCls(z.pct)" :style="{ width: z.pct + '%' }"></div>
            </div>
            <span class="w-10 text-right text-xs text-slate-500 tabular-nums">{{ z.pct }}%</span>
          </div>
        </div>
        <div class="rounded-2xl bg-white p-4 shadow-card">
          <div class="text-sm font-semibold mb-1">和值走势</div>
          <div class="text-xs text-slate-400 mb-3">近 20 期 · 平均 {{ a.avgSum }}</div>
          <svg viewBox="0 0 320 90" class="w-full h-24" preserveAspectRatio="none">
            <polyline :points="sumPoints" fill="none" stroke="#e53935" stroke-width="2" stroke-linejoin="round" />
            <line x1="0" :y1="85 - (a.avgSum/180)*75" x2="320" :y2="85 - (a.avgSum/180)*75" stroke="#94a3b8" stroke-width="1" stroke-dasharray="4 3" />
          </svg>
          <div class="flex justify-between text-xs text-slate-400 mt-1">
            <span>{{ a.sumTrend[0]?.no }}</span><span>平均值 {{ a.avgSum }}</span><span>{{ a.sumTrend[a.sumTrend.length-1]?.no }}</span>
          </div>
        </div>
      </div>

      <!-- ========== 策略回测 ========== -->
      <div v-if="tab === 'backtest'" class="mx-4 mt-4 space-y-4">
        <div class="rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-700 text-white p-4 shadow-card">
          <div class="text-sm font-bold">选号策略回测</div>
          <div class="text-[11px] text-white/75 mt-1.5 leading-relaxed">
            用近 140 期历史数据滚动模拟：每期用前 60 期训练，按各策略生成号码，再与该期实际开奖比对，统计平均命中数。仅作参考娱乐，历史规律不代表未来。
          </div>
        </div>

        <div class="rounded-2xl bg-white p-4 shadow-card space-y-4">
          <div v-for="row in backtestRows" :key="row.mode">
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-sm font-semibold flex items-center gap-1.5">
                {{ row.label }}
                <span v-if="backtestBest && row.mode === backtestBest.mode" class="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">表现最佳</span>
              </span>
              <span class="text-xs text-slate-500">平均命中 <b class="text-lottery-red">{{ row.avgHit }}</b> 个</span>
            </div>
            <div class="flex items-center gap-3">
              <div class="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full rounded-full transition-all duration-500"
                  :class="row.avgHit >= 2.5 ? 'bg-lottery-red' : row.avgHit >= 2 ? 'bg-orange-400' : 'bg-sky-500'"
                  :style="{ width: Math.min(100, row.avgHit / (game === 'ssq' ? 6 : 5) * 100) + '%' }"></div>
              </div>
              <span class="text-[11px] text-slate-400 w-24 text-right">过半率 {{ row.hitRate }}% · 最高 {{ row.best }}</span>
            </div>
          </div>
        </div>

        <div class="rounded-2xl bg-amber-50 border border-amber-100 p-3.5">
          <div class="text-xs text-amber-800 leading-relaxed">
            <b>说明</b>：各策略差异很小，因为每期开奖本质独立随机。"热号/冷号"并不会提高中奖概率，回测结果仅供娱乐参考，请理性购彩。
          </div>
        </div>
      </div>

      <div v-if="!a" class="p-6 text-center text-slate-400 text-sm">分析数据加载中…</div>
    </template>
  </div>
</template>
