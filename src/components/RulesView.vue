<script setup lang="ts">
import { computed, ref } from 'vue'
import type { GameType, HistoryData } from '../types'
import { prizeRuleList } from '../lib/prize'
import CalculatorView from './CalculatorView.vue'
import type { CalcSavePayload } from './CalcResultDialog.vue'

const props = defineProps<{ game: GameType; history: HistoryData }>()
const emit = defineEmits<{ (e: 'save-record', payload: CalcSavePayload): void }>()
// 必须用 computed：切换彩种时 props.game 变化，ref 只在创建时取一次值
const rules = computed(() => prizeRuleList(props.game))
const gameName = computed(() => props.game === 'ssq' ? '双色球' : '超级大乐透')
</script>

<template>
  <div class="h-full overflow-y-auto no-scrollbar pb-24 fade-in">
    <!-- 算奖工具 -->
    <div class="mx-4 mt-4">
      <CalculatorView :game="game" :history="history" @save-record="emit('save-record', $event)" />
    </div>

    <div class="mx-4 mt-4 rounded-2xl bg-gradient-to-br from-lottery-redDark to-red-700 text-white p-5 shadow-card">
      <div class="text-lg font-bold">{{ gameName }} · 奖级规则</div>
      <div class="text-xs text-white/75 mt-2 leading-relaxed">
        <template v-if="game === 'ssq'">红球 1-33 选 6 个，蓝球 1-16 选 1 个。每周二、四、日开奖。三等奖至六等奖为固定奖，一、二等奖为浮动奖。</template>
        <template v-else>前区 01-35 选 5 个，后区 01-12 选 2 个。每周一、三、六开奖。三等奖至九等奖为固定奖，一二等奖为浮动奖；追加投注中一二等奖可多得80%浮动奖奖金。</template>
      </div>
    </div>

    <div class="mx-4 mt-4 rounded-2xl bg-white shadow-card overflow-hidden">
      <div class="grid grid-cols-12 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-500">
        <div class="col-span-3">奖级</div>
        <div class="col-span-5">中奖条件</div>
        <div class="col-span-4 text-right">单注奖金</div>
      </div>
      <div v-for="r in rules" :key="r.level" class="grid grid-cols-12 px-4 py-3.5 items-center border-t border-slate-100">
        <div class="col-span-3">
          <span class="font-semibold text-sm" :class="r.level <= 2 ? 'text-lottery-red' : 'text-slate-700'">{{ r.name }}</span>
        </div>
        <div class="col-span-5 text-xs text-slate-500">{{ r.condition }}</div>
        <div class="col-span-4 text-right">
          <span v-if="r.floating" class="text-lottery-red font-semibold text-sm">浮动</span>
          <span v-else class="font-num font-bold text-slate-700">¥{{ r.fixed?.toLocaleString() }}</span>
        </div>
      </div>
    </div>

    <div class="mx-4 mt-4 rounded-2xl bg-amber-50 border border-amber-200 p-4">
      <div class="text-sm font-semibold text-amber-800 mb-2 flex items-center gap-1.5"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>理性购彩提示</div>
      <div class="text-xs text-amber-700 leading-relaxed">本工具仅供娱乐参考，号码随机生成，中奖纯属概率事件，不保证中奖。请理性投注，未满18周岁禁止购彩。中奖信息以彩票中心官方开奖公告为准。</div>
    </div>
  </div>
</template>
