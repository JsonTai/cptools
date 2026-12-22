<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { GameType, WinResult } from '../types'

const props = defineProps<{
  visible: boolean
  game: GameType
  issueNo: string
  date: string
  myMain: number[]
  mySub: number[]
  drawMain: number[]
  drawSub: number[]
  addon?: boolean
  result: WinResult
}>()
export interface CalcSavePayload {
  game: GameType
  issueNo: string
  date: string
  main: number[]
  sub: number[]
  addon?: boolean
  result: WinResult
}
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'again'): void
  (e: 'save', payload: CalcSavePayload): void
}>()

function doSave() {
  emit('save', {
    game: props.game,
    issueNo: props.issueNo,
    date: props.date,
    main: [...props.myMain],
    sub: [...props.mySub],
    addon: !!props.addon,
    result: props.result,
  })
}

const showCard = ref(false)
watch(() => props.visible, v => { showCard.value = v })

const won = computed(() => props.result.won)
const gameName = computed(() => props.game === 'ssq' ? '双色球' : '大乐透')
const mainLabel = computed(() => props.game === 'ssq' ? '红球' : '前区')
const subLabel = computed(() => props.game === 'ssq' ? '蓝球' : '后区')

const money = computed(() => props.result.amount > 0 ? '¥' + props.result.amount.toLocaleString() : '以官方公告为准')
const addonMoney = computed(() => props.result.addonAmount && props.result.addonAmount > 0 ? '¥' + props.result.addonAmount.toLocaleString() : '')

const hitText = computed(() => props.game === 'ssq'
  ? `${mainLabel.value}命中 ${props.result.redHit ?? 0} 个 · ${subLabel.value}${(props.result.blueHit ?? 0) ? '命中' : '未中'}`
  : `${mainLabel.value}命中 ${props.result.frontHit ?? 0} 个 · ${subLabel.value}命中 ${props.result.backHit ?? 0} 个`)

const lowestRule = computed(() => props.game === 'ssq'
  ? '双色球最低奖：中 0+1 / 1+1 / 2+1 即可获 5 元'
  : '大乐透最低奖：中 0+2 / 1+2 / 2+1 / 3+0 即可获 5 元')

const confetti = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 41 + 5) % 100,
  delay: (i % 6) * 0.35,
  duration: 2.6 + (i % 4) * 0.5,
  color: ['#FFD76A', '#ff6b6b', '#fff2c8', '#ff9f43', '#ffd0d0'][i % 5],
  width: 5 + (i % 3) * 2,
}))

function pad(n: number) { return String(n).padStart(2, '0') }
function hitMain(n: number) { return props.drawMain.includes(n) }
function hitSub(n: number) { return props.drawSub.includes(n) }
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="d-mask" @click.self="emit('close')">
      <!-- ===== 中奖态 ===== -->
      <div v-if="won" class="d-card d-win" :class="showCard ? 'd-in' : ''">
        <div class="d-rays"></div>
        <div v-for="(c, i) in confetti" :key="i" class="d-confetti"
          :style="{ left: c.left + '%', background: c.color, width: c.width + 'px', height: (c.width * 2) + 'px', animationDelay: c.delay + 's', animationDuration: c.duration + 's' }"></div>
        <div class="d-trophy">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#fff3c4" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3"/></svg>
        </div>
        <div class="d-win-title">恭喜中奖</div>
        <div class="d-sub">{{ gameName }} · 第 {{ issueNo }} 期 · {{ date }}</div>
        <div class="d-badge">{{ result.prizeName }}</div>
        <div class="d-amt-label">单注奖金</div>
        <div class="d-amt">{{ money }}</div>
        <div v-if="addonMoney" class="d-addon">追加奖金 {{ addonMoney }}</div>
        <div class="d-divider"></div>
        <div class="d-cmp d-cmp-win">
          <div class="d-row">
            <span class="d-rl">我的<br/>号码</span>
            <span class="d-balls">
              <span v-for="(n, i) in myMain" :key="'mm'+i" class="d-ball d-ball-red" :class="{ 'd-hit-gold': hitMain(n) }">{{ pad(n) }}</span>
              <span v-for="(n, i) in mySub" :key="'ms'+i" class="d-ball d-ball-blue" :class="{ 'd-hit-gold': hitSub(n) }">{{ pad(n) }}</span>
            </span>
          </div>
          <div class="d-row">
            <span class="d-rl">开奖<br/>号码</span>
            <span class="d-balls">
              <span v-for="(n, i) in drawMain" :key="'dm'+i" class="d-ball d-ball-red">{{ pad(n) }}</span>
              <span v-for="(n, i) in drawSub" :key="'ds'+i" class="d-ball d-ball-blue">{{ pad(n) }}</span>
            </span>
          </div>
          <div class="d-hit-txt">金边 = 命中号码 · {{ hitText }}</div>
        </div>
        <div class="d-note">真幸运！请核对票面信息，中奖兑奖以官方设备为准</div>
        <div class="d-btns">
          <button class="d-btn d-btn-ghost" @click="emit('again')">再算一次</button>
          <button class="d-btn d-btn-save" @click="doSave">存记录</button>
          <button class="d-btn d-btn-gold" @click="emit('close')">收下</button>
        </div>
      </div>

      <!-- ===== 未中奖态 ===== -->
      <div v-else class="d-card d-lose" :class="showCard ? 'd-in' : ''">
        <div class="d-lose-icon">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>
        </div>
        <div class="d-lose-title">很遗憾，未中奖</div>
        <div class="d-sub d-sub-lose">{{ gameName }} · 第 {{ issueNo }} 期 · {{ date }}</div>
        <div class="d-hit-pill">命中 <b>{{ mainLabel }} {{ result.redHit ?? result.frontHit ?? 0 }} 个</b> · {{ subLabel }}{{ (result.blueHit || result.backHit) ? '命中' : '未中' }}</div>
        <div class="d-cmp d-cmp-lose">
          <div class="d-row">
            <span class="d-rl d-rl-lose">我的<br/>号码</span>
            <span class="d-balls">
              <span v-for="(n, i) in myMain" :key="'lm'+i" class="d-ball d-ball-red" :class="[hitMain(n) ? 'd-hit-blue' : 'd-dim']">{{ pad(n) }}</span>
              <span v-for="(n, i) in mySub" :key="'ls'+i" class="d-ball d-ball-blue" :class="[hitSub(n) ? 'd-hit-blue' : 'd-dim']">{{ pad(n) }}</span>
            </span>
          </div>
          <div class="d-row">
            <span class="d-rl d-rl-lose">开奖<br/>号码</span>
            <span class="d-balls">
              <span v-for="(n, i) in drawMain" :key="'om'+i" class="d-ball d-ball-red" :class="{ 'd-hit-blue': hitMain(n) }">{{ pad(n) }}</span>
              <span v-for="(n, i) in drawSub" :key="'os'+i" class="d-ball d-ball-blue" :class="{ 'd-hit-blue': hitSub(n) }">{{ pad(n) }}</span>
            </span>
          </div>
          <div class="d-legend">
            <span><i class="d-lg1"></i>命中号码</span>
            <span><i class="d-lg2"></i>我的号码未中</span>
          </div>
        </div>
        <div class="d-lose-note"><strong>差一点点，再接再厉！</strong><br/>本次未达到中奖条件，下期好运也许就在眼前。</div>
        <div class="d-rule">{{ lowestRule }}</div>
        <div class="d-btns">
          <button class="d-btn d-btn-lose-ghost" @click="emit('again')">重输</button>
          <button class="d-btn d-btn-save-lose" @click="doSave">存记录</button>
          <button class="d-btn d-btn-blue" @click="emit('close')">知道了</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.d-mask {
  position: fixed; inset: 0; z-index: 90;
  background: rgba(15, 23, 42, 0.55);
  display: flex; align-items: center; justify-content: center;
  padding: 20px;
}
.d-card {
  width: 100%; max-width: 400px;
  border-radius: 22px;
  padding: 22px 18px 18px;
  position: relative; overflow: hidden; text-align: center;
  max-height: 90vh; overflow-y: auto;
}
.d-in { animation: cardIn 0.45s cubic-bezier(.2, .9, .3, 1.2) both; }
.d-win {
  background: linear-gradient(165deg, #b71c1c 0%, #8e1414 55%, #6d0f0f 100%);
  border: 2px solid #FFD76A;
  box-shadow: 0 0 0 6px rgba(255, 215, 106, 0.12), 0 24px 60px rgba(0, 0, 0, 0.55);
}
.d-lose {
  background: #fff;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
}
.d-rays {
  position: absolute; left: 50%; top: -140px;
  width: 420px; height: 420px; transform: translateX(-50%);
  background: repeating-conic-gradient(from 0deg, rgba(255, 215, 106, 0.16) 0deg 7deg, transparent 7deg 18deg);
  border-radius: 50%; animation: raySpin 26s linear infinite; pointer-events: none;
}
.d-trophy {
  width: 56px; height: 56px; margin: 2px auto 6px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(circle at 35% 30%, #fff6d0, #FFD76A 55%, #F5A623);
  box-shadow: 0 0 28px rgba(255, 215, 106, 0.7);
  position: relative;
}
.d-win-title {
  font-size: 25px; font-weight: 900; letter-spacing: 3px;
  background: linear-gradient(180deg, #fff8dc, #FFD76A 60%, #F5A623);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  text-shadow: 0 2px 14px rgba(255, 215, 106, 0.35);
  position: relative;
}
.d-sub { color: rgba(255, 255, 255, 0.8); font-size: 12px; margin-bottom: 12px; position: relative; }
.d-sub-lose { color: #94a3b8; }
.d-badge {
  display: inline-block; padding: 5px 18px; border-radius: 999px;
  background: linear-gradient(90deg, #F5A623, #FFD76A);
  color: #7a0f0f; font-weight: 900; font-size: 14px;
  box-shadow: 0 3px 12px rgba(245, 166, 35, 0.5); position: relative;
}
.d-amt-label { color: rgba(255, 255, 255, 0.75); font-size: 11px; margin-top: 12px; position: relative; }
.d-amt {
  font-size: 36px; font-weight: 900; color: #FFD76A; letter-spacing: 1px;
  text-shadow: 0 0 20px rgba(255, 215, 106, 0.6); position: relative;
  animation: amountPop 0.6s 0.2s cubic-bezier(.2, .8, .3, 1.3) both;
}
.d-addon { color: #ffe08a; font-size: 12px; margin-top: 2px; position: relative; }
.d-divider { height: 1px; background: linear-gradient(90deg, transparent, rgba(255, 215, 106, 0.5), transparent); margin: 14px 0 12px; position: relative; }
.d-cmp {
  border-radius: 14px; padding: 11px 12px; text-align: left; position: relative;
}
.d-cmp-win { background: rgba(0, 0, 0, 0.18); }
.d-cmp-lose { background: #f8fafc; border: 1px solid #eef2f7; }
.d-row { display: flex; align-items: center; gap: 8px; margin-bottom: 9px; }
.d-row:last-of-type { margin-bottom: 0; }
.d-rl { width: 30px; font-size: 11px; color: rgba(255, 255, 255, 0.7); flex-shrink: 0; line-height: 1.3; }
.d-rl-lose { color: #94a3b8; }
.d-balls { display: flex; flex-wrap: wrap; gap: 5px; }
.d-ball {
  width: 26px; height: 26px; border-radius: 50%;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 800; font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.d-ball-red { background: linear-gradient(180deg, #ff6a6a, #c62828); color: #fff; box-shadow: inset 0 -2px 3px rgba(0, 0, 0, 0.2); }
.d-ball-blue { background: linear-gradient(180deg, #5aa9ff, #0d47a1); color: #fff; box-shadow: inset 0 -2px 3px rgba(0, 0, 0, 0.2); }
.d-hit-gold { box-shadow: inset 0 -2px 3px rgba(0, 0, 0, 0.2), 0 0 0 2px #FFD76A; }
.d-hit-blue { box-shadow: inset 0 -2px 3px rgba(0, 0, 0, 0.2), 0 0 0 2px #3b82f6; }
.d-dim { opacity: 0.4; filter: grayscale(0.5); }
.d-hit-txt { font-size: 10px; color: #ffe08a; margin-top: 8px; }
.d-legend { display: flex; justify-content: center; gap: 16px; margin-top: 10px; font-size: 10px; color: #94a3b8; }
.d-legend i { display: inline-block; width: 11px; height: 11px; border-radius: 50%; vertical-align: -2px; margin-right: 4px; }
.d-lg1 { background: #3b82f6; }
.d-lg2 { background: #cbd5e1; }
.d-note { font-size: 11px; color: rgba(255, 255, 255, 0.85); margin-top: 11px; line-height: 1.6; position: relative; }
.d-lose-icon {
  width: 60px; height: 60px; margin: 2px auto 10px; border-radius: 50%;
  background: linear-gradient(135deg, #eef2ff, #e0e7ff);
  display: flex; align-items: center; justify-content: center;
}
.d-lose-title { font-size: 22px; font-weight: 900; color: #1e293b; }
.d-hit-pill {
  display: inline-block; padding: 6px 14px; border-radius: 999px;
  background: #f1f5f9; color: #64748b; font-size: 12px; font-weight: 700; margin-bottom: 14px;
}
.d-hit-pill b { color: #3b82f6; }
.d-lose-note { font-size: 12px; color: #64748b; line-height: 1.7; margin-top: 14px; }
.d-lose-note strong { color: #1e293b; }
.d-rule { margin-top: 8px; font-size: 11px; color: #94a3b8; background: #f8fafc; border-radius: 10px; padding: 8px 10px; }
.d-btns { display: flex; gap: 10px; margin-top: 16px; position: relative; }
.d-btn {
  flex: 1; padding: 12px 0; border-radius: 12px;
  font-size: 14px; font-weight: 800; cursor: pointer; border: none;
  transition: transform 0.12s;
}
.d-btn:active { transform: scale(0.96); }
.d-btn-ghost { background: rgba(255, 255, 255, 0.14); color: #fff; border: 1px solid rgba(255, 255, 255, 0.35); }
.d-btn-gold { background: linear-gradient(90deg, #F5A623, #FFD76A); color: #6d0f0f; box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); }
.d-btn-save { background: rgba(255, 215, 106, 0.18); color: #FFD76A; border: 1px solid rgba(255, 215, 106, 0.5); }
.d-btn-lose-ghost { background: #f1f5f9; color: #475569; }
.d-btn-save-lose { background: #eef2ff; color: #4f46e5; border: 1px solid #c7d2fe; }
.d-btn-blue { background: linear-gradient(135deg, #3b82f6, #2563eb); color: #fff; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35); }
.d-confetti { position: absolute; top: -24px; border-radius: 2px; opacity: 0.9; animation: confettiFall linear infinite; pointer-events: none; }

@keyframes raySpin { to { transform: translateX(-50%) rotate(360deg); } }
@keyframes cardIn { from { transform: scale(0.75) translateY(20px); opacity: 0; } to { transform: scale(1) translateY(0); opacity: 1; } }
@keyframes amountPop { from { transform: scale(0.5); opacity: 0; } 60% { transform: scale(1.15); } to { transform: scale(1); opacity: 1; } }
@keyframes confettiFall { 0% { transform: translateY(0) rotate(0); opacity: 0; } 10% { opacity: 1; } 100% { transform: translateY(750px) rotate(620deg); opacity: 0; } }

@media (prefers-reduced-motion: reduce) {
  .d-rays, .d-amt, .d-in, .d-confetti { animation: none; }
}
</style>
