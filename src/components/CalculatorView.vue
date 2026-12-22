<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GameType, HistoryData, WinResult, SSQDraw, DLTDraw } from '../types'
import { checkWin } from '../lib/prize'
import { detailFromSnapshot, fetchDrawDetail, getDrawCached } from '../lib/datasource'
import LotteryBall from './LotteryBall.vue'
import CalcResultDialog from './CalcResultDialog.vue'
import type { CalcSavePayload } from './CalcResultDialog.vue'

const props = defineProps<{ game: GameType; history: HistoryData }>()
const emit = defineEmits<{ (e: 'save-record', payload: CalcSavePayload): void }>()

function onCalcSave(p: CalcSavePayload) {
  emit('save-record', p)
  showResult.value = false
}

const mainMax = computed(() => props.game === 'ssq' ? 33 : 35)
const subMax = computed(() => props.game === 'ssq' ? 16 : 12)
const mainCount = computed(() => props.game === 'ssq' ? 6 : 5)
const subCount = computed(() => props.game === 'ssq' ? 1 : 2)
const mainColor = computed(() => props.game === 'ssq' ? 'red' : 'front')
const subColor = computed(() => props.game === 'ssq' ? 'blue' : 'back')
const mainLabel = computed(() => props.game === 'ssq' ? '红球' : '前区')
const subLabel = computed(() => props.game === 'ssq' ? '蓝球' : '后区')

const drawList = computed<(SSQDraw | DLTDraw)[]>(() => props.game === 'ssq' ? props.history.ssq : props.history.dlt)
const selectedNo = ref('')
const selectedDraw = computed(() => drawList.value.find(d => d.no === selectedNo.value) ?? null)
const mainNums = ref<number[]>([])
const subNums = ref<number[]>([])
const addon = ref(false)
const result = ref<WinResult | null>(null)
const showResult = ref(false)
// 弹窗展示的开奖号必须与判奖所用的 detail 一致，不能拿内置快照的号码
const calcDraw = ref<{ main: number[]; sub: number[] }>({ main: [], sub: [] })
const calculating = ref(false)
const ocrMsg = ref('')
const showPicker = ref(false)

watch(() => props.game, () => {
  selectedNo.value = drawList.value[0]?.no ?? ''
  mainNums.value = []
  subNums.value = []
  result.value = null
  showResult.value = false
  calcDraw.value = { main: [], sub: [] }
  ocrMsg.value = ''
  showPicker.value = false
}, { immediate: true })

function numsOf(d: SSQDraw | DLTDraw) {
  return 'red' in d ? { main: d.red, sub: [d.blue] } : { main: d.front, sub: d.back }
}
function selectNo(no: string) {
  selectedNo.value = no
  result.value = null
  showPicker.value = false
}

function toggleMain(n: number) {
  const arr = [...mainNums.value]
  const i = arr.indexOf(n)
  if (i >= 0) arr.splice(i, 1)
  else if (arr.length < mainCount.value) arr.push(n)
  mainNums.value = arr.sort((a, b) => a - b)
  result.value = null
}
function toggleSub(n: number) {
  const arr = [...subNums.value]
  const i = arr.indexOf(n)
  if (i >= 0) arr.splice(i, 1)
  else if (arr.length < subCount.value) arr.push(n)
  subNums.value = arr.sort((a, b) => a - b)
  result.value = null
}

const canCalc = computed(() => selectedNo.value && mainNums.value.length === mainCount.value && subNums.value.length === subCount.value)

async function doCalc() {
  if (!canCalc.value) return
  calculating.value = true
  result.value = null
  ocrMsg.value = ''
  try {
    // 本地优先：缓存/内置快照命中时立即出结果，不等待网络
    let detail = getDrawCached(props.game, selectedNo.value)
      ?? detailFromSnapshot(props.game, selectedNo.value, props.history)
    if (!detail) {
      // 本地缺失时再联网拉取，最多等 6 秒，失败仍回退快照
      detail = await Promise.race([
        fetchDrawDetail(props.game, selectedNo.value),
        new Promise<null>(res => setTimeout(() => res(null), 6000)),
      ]) ?? detailFromSnapshot(props.game, selectedNo.value, props.history)
    }
    if (!detail) { ocrMsg.value = '未找到该期开奖数据'; return }
    // 弹窗展示与判奖共用同一份开奖数据
    calcDraw.value = props.game === 'ssq'
      ? { main: detail.red ?? [], sub: detail.blue != null ? [detail.blue] : [] }
      : { main: detail.front ?? [], sub: detail.back ?? [] }
    const fakeRecord = props.game === 'ssq'
      ? { id: '', game: 'ssq' as const, red: mainNums.value, blue: subNums.value[0], targetNo: selectedNo.value, targetDate: detail.date, createdAt: 0, source: 'manual' as const }
      : { id: '', game: 'dlt' as const, front: mainNums.value, back: subNums.value, addon: addon.value, targetNo: selectedNo.value, targetDate: detail.date, createdAt: 0, source: 'manual' as const }
    result.value = checkWin(fakeRecord as any, detail)
    showResult.value = true
  } finally {
    calculating.value = false
  }
}

function onAgain() {
  showResult.value = false
  mainNums.value = []
  subNums.value = []
  result.value = null
}

</script>

<template>
  <div class="rounded-2xl bg-white shadow-card overflow-hidden">
    <!-- 标题栏 -->
    <div class="bg-gradient-to-r from-lottery-redDark to-lottery-red px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-2 text-white">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
        <div>
          <div class="text-sm font-bold">算奖工具</div>
          <div class="text-[10px] text-white/70">选期号 · 输号码 · 查中奖</div>
        </div>
      </div>
    </div>

    <div class="p-4">
      <!-- 期号选择（自定义触发按钮） -->
      <div class="mb-4">
        <label class="text-xs text-slate-500 mb-1.5 block">选择期号（默认最近开奖期）</label>
        <button type="button" class="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer active:bg-slate-100 transition-colors" @click="showPicker = true">
          <div class="flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#e53935" stroke-width="2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
            <span class="font-num text-sm font-semibold text-slate-700">第 {{ selectedNo }} 期</span>
            <span v-if="selectedDraw" class="text-xs text-slate-400">{{ selectedDraw.date }}</span>
          </div>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
        </button>
      </div>

      <!-- 号码输入 -->
      <div class="mb-3">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs text-slate-500">{{ mainLabel }}（选 {{ mainCount }} 个）</span>
          <span class="text-[11px] text-slate-400">已选 {{ mainNums.length }}/{{ mainCount }}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <LotteryBall v-for="n in mainMax" :key="'cm'+n" :num="n" :color="mainColor" size="xs" :active="mainNums.includes(n)" @click="toggleMain(n)" />
        </div>
      </div>
      <div class="mb-4">
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs text-slate-500">{{ subLabel }}（选 {{ subCount }} 个）</span>
          <span class="text-[11px] text-slate-400">已选 {{ subNums.length }}/{{ subCount }}</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <LotteryBall v-for="n in subMax" :key="'cs'+n" :num="n" :color="subColor" size="xs" :active="subNums.includes(n)" @click="toggleSub(n)" />
        </div>
      </div>

      <label v-if="game === 'dlt'" class="flex items-center gap-2 mb-4 cursor-pointer">
        <input type="checkbox" v-model="addon" class="w-4 h-4 accent-lottery-red" @change="result = null" />
        <span class="text-xs text-slate-600">追加投注</span>
      </label>

      <div v-if="ocrMsg" class="mb-3 px-3 py-2 rounded-lg bg-sky-50 text-sky-700 text-xs leading-relaxed">{{ ocrMsg }}</div>

      <button class="w-full py-3 rounded-xl bg-lottery-red text-white font-semibold text-sm cursor-pointer active:scale-[0.99] transition-transform disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        :disabled="!canCalc || calculating" @click="doCalc">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2"/></svg>
        {{ calculating ? '查询中…' : '开始算奖' }}
      </button>
      <div v-if="!canCalc" class="text-center text-[11px] text-slate-400 mt-2">请先选齐 {{ mainCount }} 个{{ mainLabel }}和 {{ subCount }} 个{{ subLabel }}</div>

    </div>

    <!-- 算奖结果弹窗 -->
    <CalcResultDialog
      :visible="showResult"
      :game="game"
      :issue-no="selectedNo"
      :date="selectedDraw?.date ?? ''"
      :my-main="mainNums"
      :my-sub="subNums"
      :addon="addon"
      :draw-main="calcDraw.main"
      :draw-sub="calcDraw.sub"
      :result="result ?? { won: false, prizeName: '', level: 0, amount: 0, drawNumbers: '' }"
      @close="showResult = false"
      @again="onAgain"
      @save="onCalcSave"
    />

    <!-- 自定义期号选择弹框 -->
    <Teleport to="body">
      <div v-if="showPicker" class="fixed inset-0 z-[60] flex items-end" @click.self="showPicker = false">
        <div class="absolute inset-0 bg-black/45" @click="showPicker = false"></div>
        <div class="sheet-up relative w-full bg-white rounded-t-3xl max-h-[72vh] flex flex-col shadow-2xl">
          <div class="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-100">
            <div>
              <div class="text-base font-bold text-lottery-ink">选择开奖期号</div>
              <div class="text-[11px] text-slate-400 mt-0.5">共 {{ drawList.length }} 期可选</div>
            </div>
            <button class="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer text-slate-500" aria-label="关闭" @click="showPicker = false">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="overflow-y-auto px-2 py-2 no-scrollbar">
            <button v-for="d in drawList" :key="d.no" type="button"
              class="w-full flex items-center gap-3 px-3 py-3 rounded-xl mb-1 text-left cursor-pointer transition-colors"
              :class="selectedNo === d.no ? 'bg-red-50' : 'active:bg-slate-50'"
              @click="selectNo(d.no)">
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2">
                  <span class="font-num text-sm font-bold" :class="selectedNo === d.no ? 'text-lottery-red' : 'text-slate-700'">第 {{ d.no }} 期</span>
                  <span class="text-[11px] text-slate-400">{{ d.date }}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1 mt-1.5">
                  <span v-for="n in numsOf(d).main" :key="n" class="w-5 h-5 rounded-full flex items-center justify-center font-num font-bold text-[9px] text-white shadow-ball bg-gradient-to-b from-[#ff6a6a] to-[#c62828]">{{ String(n).padStart(2,'0') }}</span>
                  <span class="text-slate-300 text-[10px] mx-0.5">|</span>
                  <span v-for="n in numsOf(d).sub" :key="n" class="w-5 h-5 rounded-full flex items-center justify-center font-num font-bold text-[9px] text-white shadow-ball bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1]">{{ String(n).padStart(2,'0') }}</span>
                </div>
              </div>
              <span class="w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors"
                :class="selectedNo === d.no ? 'bg-lottery-red border-lottery-red' : 'border-slate-300'">
                <svg v-if="selectedNo === d.no" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg>
              </span>
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
