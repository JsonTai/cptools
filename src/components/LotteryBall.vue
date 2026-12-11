<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  num: number
  color?: 'red' | 'blue' | 'gold' | 'front' | 'back'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  active?: boolean
  mark?: boolean
}>(), { color: 'red', size: 'md', active: true, mark: false })

const emit = defineEmits<{ (e: 'click'): void }>()

const sizeCls = computed(() => ({
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-11 h-11 text-base',
  lg: 'w-14 h-14 text-xl',
}[props.size]))

const colorCls = computed(() => {
  if (!props.active) return 'bg-gradient-to-b from-slate-100 to-slate-200 text-slate-400 border border-slate-200 shadow-none'
  const map = {
    red: 'bg-gradient-to-b from-[#ff6a6a] to-[#c62828] text-white',
    front: 'bg-gradient-to-b from-[#ff6a6a] to-[#c62828] text-white',
    blue: 'bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1] text-white',
    back: 'bg-gradient-to-b from-[#5aa9ff] to-[#0d47a1] text-white',
    gold: 'bg-gradient-to-b from-[#ffd54f] to-[#f57f17] text-white',
  }
  return map[props.color]
})
</script>

<template>
  <button
    type="button"
    class="lottery-ball inline-flex items-center justify-center rounded-full font-num font-bold tabular-nums shadow-ball transition-transform duration-150 select-none"
    :class="[sizeCls, colorCls]"
    :aria-label="`号码 ${num}`"
    @click="emit('click')"
  >
    <span>{{ String(num).padStart(2, '0') }}</span>
    <span v-if="mark" class="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border border-white"></span>
  </button>
</template>
