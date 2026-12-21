<script setup lang="ts">
import { computed } from 'vue'
import type { GameType } from '../types'
import { dailyRecommendation, MODEL_VERSION } from '../lib/model'
import LotteryBall from './LotteryBall.vue'

const props = defineProps<{
  game: GameType
  todayKey: string
  added: Record<GameType, boolean>
}>()
const emit = defineEmits<{
  (e: 'add', payload: { game: GameType; main: number[]; sub: number[] }): void
}>()

const current = computed(() => {
  const rec = dailyRecommendation(props.game, props.todayKey)
  if (props.game === 'ssq') {
    return {
      game: 'ssq' as const,
      label: '双色球',
      rec,
      mainColor: 'red' as const,
      subColor: 'blue' as const,
    }
  }
  return {
    game: 'dlt' as const,
    label: '大乐透',
    rec,
    mainColor: 'front' as const,
    subColor: 'back' as const,
  }
})

function onAdd() {
  const row = current.value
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

    <div>
      <div class="flex items-center justify-between mb-1.5">
        <span class="text-xs font-semibold" :class="current.game === 'ssq' ? 'text-lottery-red' : 'text-lottery-blue'">
          今日{{ current.label }}最优号
        </span>
        <button
          type="button"
          class="text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-all cursor-pointer disabled:cursor-default"
          :class="added[current.game] ? 'bg-slate-100 text-slate-400' : 'bg-lottery-red text-white active:scale-95 shadow-sm'"
          :disabled="added[current.game]"
          :aria-label="`将今日${current.label}推荐添加到记录`"
          @click="onAdd"
        >
          {{ added[current.game] ? '✓ 已添加' : '+ 添加到记录' }}
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 min-h-[36px]">
        <LotteryBall v-for="n in current.rec.main" :key="current.game + 'm' + n" :num="n" :color="current.mainColor" size="sm" />
        <span class="text-slate-300 mx-0.5">|</span>
        <LotteryBall v-for="n in current.rec.sub" :key="current.game + 's' + n" :num="n" :color="current.subColor" size="sm" />
      </div>
    </div>
  </section>
</template>
