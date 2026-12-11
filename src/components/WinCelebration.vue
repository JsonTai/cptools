<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GameType, WinResult } from '../types'

const props = defineProps<{
  visible: boolean
  game: GameType
  issueNo: string
  result: WinResult
  mainNums: number[]   // 开奖主区号码（红/前区）
  subNums: number[]    // 开奖副区号码（蓝/后区）
}>()
const emit = defineEmits<{ (e: 'close'): void }>()

const showCard = ref(false)
const confetti = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: (i % 6) * 0.35,
  duration: 2.6 + (i % 4) * 0.5,
  color: ['#FFD76A', '#ff6b6b', '#fff2c8', '#ff9f43', '#ffd0d0'][i % 5],
  width: 5 + (i % 3) * 2,
}))

watch(() => props.visible, v => { showCard.value = v })

const gameName = computed(() => props.game === 'ssq' ? '双色球' : '大乐透')
const mainLabel = computed(() => props.game === 'ssq' ? '红球' : '前区')
const subLabel = computed(() => props.game === 'ssq' ? '蓝球' : '后区')
const amountText = computed(() => {
  const total = (props.result.amount || 0) + (props.result.addonAmount || 0)
  return total > 0 ? `¥${total.toLocaleString()}` : '以官方公告为准'
})

function fmt(n: number) { return String(n).padStart(2, '0') }
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="fixed inset-0 z-[80] flex items-center justify-center px-5" @click.self="emit('close')">
      <!-- 遮罩 -->
      <div class="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
      <!-- 放射光芒 -->
      <div class="win-rays absolute left-1/2 top-1/2 w-[140vw] h-[140vw] rounded-full pointer-events-none"></div>
      <!-- 彩带 -->
      <div class="absolute inset-0 overflow-hidden pointer-events-none">
        <i v-for="(c, i) in confetti" :key="i" class="confetti absolute -top-6 rounded-sm"
          :style="{ left: c.left + '%', background: c.color, width: c.width + 'px', height: (c.width * 2) + 'px', animationDelay: c.delay + 's', animationDuration: c.duration + 's' }"></i>
      </div>

      <!-- 卡片 -->
      <div class="win-card relative w-full max-w-[360px] rounded-[28px] overflow-hidden px-6 pt-7 pb-6 text-center"
        :class="showCard ? 'card-in' : ''">
        <!-- 奖杯 -->
        <div class="trophy mx-auto mb-2 w-[68px] h-[68px] rounded-full flex items-center justify-center">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#8E1414" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v2a4 4 0 0 0 4 4M17 6h3v2a4 4 0 0 1-4 4"/></svg>
        </div>
        <!-- 标题 -->
        <div class="win-title">恭喜中奖</div>
        <!-- 奖级徽章 -->
        <div class="inline-block mt-2.5 px-4 py-1 rounded-full text-xs font-extrabold text-[#7a100f] shadow-md win-badge">{{ result.prizeName }}</div>
        <!-- 金额 -->
        <div class="mt-4 text-xs text-white/70">中奖金额</div>
        <div class="win-amount mt-1 font-num tabular-nums">{{ amountText }}</div>
        <!-- 分隔 -->
        <div class="mt-5 pt-4 border-t border-[#FFD76A]/30">
          <div class="text-[11px] text-white/65 mb-2.5">第 {{ issueNo }} 期 · {{ gameName }}</div>
          <div class="flex flex-wrap items-center justify-center gap-1.5">
            <span v-for="n in mainNums" :key="'m'+n" class="win-ball-main">{{ fmt(n) }}</span>
            <span class="text-white/40 mx-0.5 text-xs">|</span>
            <span v-for="n in subNums" :key="'s'+n" class="win-ball-sub">{{ fmt(n) }}</span>
          </div>
          <div class="mt-2.5 text-[10px] text-white/50">{{ mainLabel }}命中 {{ result.redHit ?? result.frontHit }} 个 · {{ subLabel }}{{ (result.blueHit || result.backHit) ? '命中' : '未中' }}</div>
        </div>
        <!-- 按钮 -->
        <button class="mt-5 w-full py-3 rounded-xl font-bold text-sm text-[#6d0f0f] cursor-pointer active:scale-[0.98] transition-transform win-btn" @click="emit('close')">开心收下</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.win-rays {
  background: repeating-conic-gradient(from 0deg, rgba(255, 215, 106, 0.18) 0deg 6deg, transparent 6deg 14deg);
  transform: translate(-50%, -50%);
  animation: raySpin 26s linear infinite;
}
.win-card {
  background: linear-gradient(165deg, #b71c1c 0%, #8e1414 55%, #6d0f0f 100%);
  border: 2px solid #FFD76A;
  box-shadow: 0 0 0 6px rgba(255, 215, 106, 0.12), 0 24px 60px rgba(0, 0, 0, 0.55);
}
.card-in { animation: cardIn 0.5s cubic-bezier(.2, .9, .3, 1.2) both; }
.card-out { animation: cardOut 0.3s ease both; }
.trophy {
  background: radial-gradient(circle at 35% 30%, #fff6d0, #FFD76A 55%, #F5A623);
  box-shadow: 0 0 28px rgba(255, 215, 106, 0.7);
}
.win-title {
  font-size: 26px;
  font-weight: 900;
  letter-spacing: 3px;
  background: linear-gradient(180deg, #fff8dc, #FFD76A 60%, #F5A623);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  text-shadow: 0 2px 14px rgba(255, 215, 106, 0.35);
}
.win-badge { background: linear-gradient(90deg, #F5A623, #FFD76A); }
.win-amount {
  font-size: 36px;
  font-weight: 900;
  color: #FFD76A;
  letter-spacing: 1px;
  text-shadow: 0 0 20px rgba(255, 215, 106, 0.6);
  animation: amountPop 0.6s 0.25s cubic-bezier(.2, .8, .3, 1.3) both;
}
.win-ball-main, .win-ball-sub {
  width: 28px; height: 28px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 800; font-variant-numeric: tabular-nums;
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.3);
}
.win-ball-main { background: linear-gradient(180deg, #fff, #ffe0e0); color: #b71c1c; }
.win-ball-sub { background: linear-gradient(180deg, #dbeafe, #93c5fd); color: #0d47a1; }
.win-btn { background: linear-gradient(90deg, #F5A623, #FFD76A); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); }
.confetti { animation: confettiFall linear infinite; }

@keyframes raySpin { to { transform: translate(-50%, -50%) rotate(360deg); } }
@keyframes cardIn { from { transform: scale(0.7) translateY(20px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
@keyframes cardOut { to { transform: scale(0.85); opacity: 0; } }
@keyframes amountPop { from { transform: scale(0.5); opacity: 0; } 60% { transform: scale(1.15); } to { transform: scale(1); opacity: 1; } }
@keyframes confettiFall { 0% { transform: translateY(0) rotate(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(110vh) rotate(620deg); opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .win-rays, .win-amount, .card-in, .confetti { animation: none; }
}
</style>
