<script setup lang="ts">
import { computed } from 'vue'
import type { GameType } from '../types'
import { dailyRecommendation, MODEL_VERSION } from '../lib/model'
import LotteryBall from './LotteryBall.vue'

const props = defineProps<{
  todayKey: string
  added: Record<GameType, boolean>
}>()
const emit = defineEmits<{
  (e: 'add', payload: { game: GameType; main: number[]; sub: number[] }): void
}>()

const rows = computed(() => {
  const ssq = dailyRecommendation('ssq', props.todayKey)
  const dlt = dailyRecommendation('dlt', props.todayKey)
  return [
    { game: 'ssq' as const, label: '双色球', rec: ssq, mainColor: 'red' as const, subColor: 'blue' as const },
    { game: 'dlt' as const, label: '大乐透', rec: dlt, mainColor: 'front' as const, subColor: 'back' as const },
  ]
})

function onAdd(row: typeof rows.value[number]) {
  if (props.added[row.game]) return
  emit('add', { game: row.game, main: [...row.rec.main], sub: [...row.rec.sub] })
}
</script>

<template>
  <section class="mx-4 mt-3 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-white p-3.5 shadow-card border border-amber-100">
    <div class="flex items-center justify-between gap-2 mb-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="text-sm font-bold text-lottery-ink">今日推荐</span>
        <span class="text-[10px] font-semibold text-amber-700 bg-amber-100 rounded-full px-2 py-0.5 whitespace-nowrap">{{ MODEL_VERSION }}</span>
      </div>
      <span class="text-[10px] text-slate-400 whitespace-nowrap">每日更新 · 结构约束均匀抽样</span>
    </div>

    <div v-for="row in rows" :key="row.game" class="py-2 border-t border-amber-100/80 first:border-t-0 first:pt-0 last:pb-0">
      <div class="flex items-center justify-between mb-1.5">
        <span class="text-xs font-semibold" :class="row.game === 'ssq' ? 'text-lottery-red' : 'text-lottery-blue'">{{ row.label }}</span>
        <button
          type="button"
          class="text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all cursor-pointer disabled:cursor-default"
          :class="added[row.game] ? 'bg-slate-100 text-slate-400' : 'bg-lottery-red text-white active:scale-95 shadow-sm'"
          :disabled="added[row.game]"
          :aria-label="`将今日${row.label}推荐添加到记录`"
          @click="onAdd(row)"
        >
          {{ added[row.game] ? '✓ 已添加' : '+ 添加到记录' }}
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 min-h-[36px]">
        <LotteryBall v-for="n in row.rec.main" :key="row.game + 'm' + n" :num="n" :color="row.mainColor" size="sm" />
        <span class="text-slate-300 mx-0.5">|</span>
        <LotteryBall v-for="n in row.rec.sub" :key="row.game + 's' + n" :num="n" :color="row.subColor" size="sm" />
      </div>
    </div>
  </section>
</template>
