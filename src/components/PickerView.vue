<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GameType } from '../types'
import { weightedPick, type AnalysisResult } from '../lib/analysis'
import { sampleTicket } from '../lib/model'
import LotteryBall from './LotteryBall.vue'
import DailyPickCard from './DailyPickCard.vue'

const props = defineProps<{
  game: GameType
  analysis: AnalysisResult | null
  currentNo: string
  drawDateText: string
  countdown?: string
  saving?: boolean
  todayKey: string
  dailyAdded: Record<GameType, boolean>
}>()
const emit = defineEmits<{
  (e: 'save', payload: SavePayload): void
  (e: 'save-daily', payload: { game: GameType; main: number[]; sub: number[] }): void
}>()

export interface SavePayload {
  main: number[]
  sub: number[]
  addon: boolean
}

const mode = ref<'random' | 'hot' | 'cold' | 'balance'>('random')
const poolExpanded = ref(false)
const mainNums = ref<number[]>([])
const subNums = ref<number[]>([])
const addon = ref(false)

const mainMax = computed(() => props.game === 'ssq' ? 33 : 35)
const subMax = computed(() => props.game === 'ssq' ? 16 : 12)
const mainCount = computed(() => props.game === 'ssq' ? 6 : 5)
const subCount = computed(() => props.game === 'ssq' ? 1 : 2)
const mainColor = computed(() => props.game === 'ssq' ? 'red' : 'front')
const subColor = computed(() => props.game === 'ssq' ? 'blue' : 'back')
const mainLabel = computed(() => props.game === 'ssq' ? '红球' : '前区')
const subLabel = computed(() => props.game === 'ssq' ? '蓝球' : '后区')

const mainPool = computed(() => Array.from({ length: mainMax.value }, (_, i) => i + 1))
const subPool = computed(() => Array.from({ length: subMax.value }, (_, i) => i + 1))

const canSave = computed(() => mainNums.value.length === mainCount.value && subNums.value.length === subCount.value)

const rolling = ref(false)
// 滚动时的临时跳动号码；非滚动时展示直接派生自真实号码
const rollingMain = ref<number[]>([])
const rollingSub = ref<number[]>([])
const displayMain = computed(() => rolling.value ? rollingMain.value : mainNums.value)
const displaySub = computed(() => rolling.value ? rollingSub.value : subNums.value)
const animKey = ref(0)
let rollTimer: ReturnType<typeof setInterval> | null = null

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function randomDisplay(count: number, max: number): number[] {
  return Array.from({ length: count }, () => Math.floor(Math.random() * max) + 1)
}

function generate() {
  const a = props.analysis
  let main: number[]
  let sub: number[]
  if (mode.value === 'random') {
    // CC-OPT v3：单注最优 = 结构合法集合内均匀抽样
    const t = sampleTicket(props.game)
    main = t.main
    sub = t.sub
  } else {
    main = a ? weightedPick(a.stats, mainCount.value, mode.value, mainMax.value) : pickRandom(mainCount.value, mainMax.value)
    sub = pickRandom(subCount.value, subMax.value)
  }

  // 尊重"减少动态效果"：直接落定
  if (prefersReducedMotion()) {
    mainNums.value = main
    subNums.value = sub
    animKey.value++
    return
  }

  // 启动滚动动画
  if (rollTimer) clearInterval(rollTimer)
  rolling.value = true
  animKey.value++
  rollingMain.value = randomDisplay(mainCount.value, mainMax.value)
  rollingSub.value = randomDisplay(subCount.value, subMax.value)
  let ticks = 0
  rollTimer = setInterval(() => {
    ticks++
    rollingMain.value = randomDisplay(mainCount.value, mainMax.value)
    rollingSub.value = randomDisplay(subCount.value, subMax.value)
    if (ticks >= 6) { // 约 480ms 滚动
      if (rollTimer) clearInterval(rollTimer)
      rollTimer = null
      rolling.value = false
      mainNums.value = main
      subNums.value = sub
      animKey.value++ // 触发落定动画
    }
  }, 80)
}

function pickRandom(count: number, max: number) {
  const pool = Array.from({ length: max }, (_, i) => i + 1)
  const out: number[] = []
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length)
    out.push(pool.splice(idx, 1)[0])
  }
  return out.sort((a, b) => a - b)
}

function toggleMain(n: number) {
  const arr = [...mainNums.value]
  const i = arr.indexOf(n)
  if (i >= 0) arr.splice(i, 1)
  else if (arr.length < mainCount.value) arr.push(n)
  mainNums.value = arr.sort((a, b) => a - b)
}
function toggleSub(n: number) {
  const arr = [...subNums.value]
  const i = arr.indexOf(n)
  if (i >= 0) arr.splice(i, 1)
  else if (arr.length < subCount.value) arr.push(n)
  subNums.value = arr.sort((a, b) => a - b)
}

watch(() => props.game, () => generate(), { immediate: true })

function doSave() {
  if (!canSave.value) return
  emit('save', { main: [...mainNums.value], sub: [...subNums.value], addon: addon.value })
}

function onAddDaily(payload: { game: GameType; main: number[]; sub: number[] }) {
  emit('save-daily', payload)
}

const modeText = computed(() => ({ random: '均匀 · 结构约束', hot: '偏热号', cold: '偏冷号', balance: '均衡' }[mode.value]))
</script>

<template>
  <div class="h-full flex flex-col fade-in">
    <!-- 可滚动内容区 -->
    <div class="flex-1 min-h-0 overflow-y-auto no-scrollbar">
    <!-- 期号信息条 -->
    <div class="mx-4 mt-3 rounded-2xl bg-gradient-to-r from-lottery-redDark to-lottery-red text-white px-4 py-2.5 shadow-card flex items-center justify-between">
      <div>
        <div class="text-xs text-white/75">当前在售期号</div>
        <div class="font-num text-2xl font-bold tracking-wide">第 {{ currentNo || '----' }} 期</div>
      </div>
      <div class="text-right">
        <div class="text-xs text-white/75">预计开奖</div>
        <div class="text-sm font-medium mt-1">{{ drawDateText }}</div>
        <div v-if="countdown" class="text-[10px] text-amber-200 mt-0.5">距开奖 {{ countdown }}</div>
      </div>
    </div>

    <!-- 今日推荐（模型 v3） -->
    <DailyPickCard :game="game" :today-key="todayKey" :added="dailyAdded" @add="onAddDaily" />

    <!-- 生成模式 -->
    <div class="mx-4 mt-3">
      <div class="text-xs text-slate-500 mb-1.5 px-1">选号策略 · {{ modeText }}</div>
      <div class="grid grid-cols-4 gap-2">
        <button v-for="m in (['random','hot','cold','balance'] as const)" :key="m"
          class="py-1.5 rounded-lg text-xs font-medium transition-colors duration-200 cursor-pointer border"
          :class="mode === m ? 'bg-lottery-red text-white border-lottery-red' : 'bg-white text-slate-600 border-slate-200 hover:border-lottery-red'"
          @click="mode = m; generate()">
          {{ { random: '随机', hot: '热号', cold: '冷号', balance: '均衡' }[m] }}
        </button>
      </div>
    </div>

    <!-- 合并选号区：本次选号 + 手动调整 -->
    <div class="mx-4 mt-3 rounded-2xl bg-white p-4 shadow-card">
      <div class="flex items-center justify-between mb-2.5">
        <div class="text-sm font-semibold text-lottery-ink">我的号码</div>
        <div class="text-xs text-slate-400">点下方号码可调整</div>
      </div>

      <!-- 本次选号（大球） -->
      <div class="bg-slate-50 rounded-xl p-2.5">
        <div class="mb-2">
          <div class="text-[11px] text-slate-500 mb-1.5">{{ mainLabel }} · 已选 {{ mainNums.length }}/{{ mainCount }}</div>
          <div class="flex flex-wrap gap-2 min-h-[44px]">
            <template v-for="(n, idx) in displayMain" :key="'s'+animKey+'-'+idx">
              <LotteryBall :num="n" :color="mainColor" size="md" :class="rolling ? 'ball-shake' : 'ball-land'"
                :style="rolling ? { animationDelay: (idx * 0.03) + 's' } : { animationDelay: (idx * 0.09) + 's' }"
                @click="!rolling && toggleMain(n)" />
            </template>
            <span v-for="i in (mainCount - displayMain.length)" :key="'m'+i" class="w-11 h-11 rounded-full border-2 border-dashed border-slate-200 inline-block"></span>
          </div>
        </div>
        <div>
          <div class="text-[11px] text-slate-500 mb-1.5">{{ subLabel }} · 已选 {{ subNums.length }}/{{ subCount }}</div>
          <div class="flex flex-wrap gap-2 min-h-[44px]">
            <template v-for="(n, idx) in displaySub" :key="'b'+animKey+'-'+idx">
              <LotteryBall :num="n" :color="subColor" size="md" :class="rolling ? 'ball-shake' : 'ball-land'"
                :style="rolling ? { animationDelay: (idx * 0.03) + 's' } : { animationDelay: (0.5 + idx * 0.09) + 's' }"
                @click="!rolling && toggleSub(n)" />
            </template>
            <span v-for="i in (subCount - displaySub.length)" :key="'s'+i" class="w-11 h-11 rounded-full border-2 border-dashed border-slate-200 inline-block"></span>
          </div>
        </div>
      </div>

      <!-- 号码池（小球）—— 可展开/收起 -->
      <div class="mt-2 border-t border-slate-100">
        <button type="button" class="w-full flex items-center justify-between py-2.5 cursor-pointer group" @click="poolExpanded = !poolExpanded" :aria-expanded="poolExpanded">
          <span class="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            手动调整号码
            <span class="text-[10px] text-slate-400 font-normal">（展开自选）</span>
          </span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" class="transition-transform duration-300" :class="poolExpanded ? 'rotate-180' : ''"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <div class="pool-collapse" :class="poolExpanded ? 'open' : ''">
          <div class="pb-1">
            <div class="text-[11px] text-slate-400 mb-1.5">{{ mainLabel }}</div>
            <div class="flex flex-wrap gap-1.5">
              <LotteryBall v-for="n in mainPool" :key="'pm'+n" :num="n" :color="mainColor" size="xs" :active="mainNums.includes(n)" @click="toggleMain(n)" />
            </div>
            <div class="text-[11px] text-slate-400 mb-1.5 mt-3">{{ subLabel }}</div>
            <div class="flex flex-wrap gap-1.5">
              <LotteryBall v-for="n in subPool" :key="'ps'+n" :num="n" :color="subColor" size="xs" :active="subNums.includes(n)" @click="toggleSub(n)" />
            </div>
          </div>
        </div>
      </div>

      <!-- 大乐透追加 -->
      <label v-if="game === 'dlt'" class="flex items-center gap-3 mt-4 pt-3 border-t border-slate-100 cursor-pointer">
        <input type="checkbox" v-model="addon" class="w-5 h-5 accent-lottery-red" />
        <span class="text-sm text-slate-700">追加投注 <span class="text-xs text-slate-400">（+1元，中一/二等奖多得80%）</span></span>
      </label>
    </div>
    </div><!-- /可滚动内容区 -->

    <!-- 底部操作栏：固定在内容区底部，不随滚动 -->
    <div class="flex-shrink-0 bg-white border-t border-slate-200 px-4 py-2 flex gap-3 z-20 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
      <button class="flex-1 py-2 rounded-lg border-2 border-lottery-red text-lottery-red font-semibold cursor-pointer active:scale-[0.98] transition-transform flex items-center justify-center gap-1.5"
        @click="generate">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/></svg>
        重新生成</button>
      <button class="flex-1 py-2 rounded-lg bg-lottery-red text-white font-semibold shadow-lg cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
        :disabled="!canSave || saving" @click="doSave">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>
        保存到记录</button>
    </div>
  </div>
</template>
