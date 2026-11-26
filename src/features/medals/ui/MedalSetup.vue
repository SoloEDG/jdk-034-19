<script setup lang="ts">
import { Medal, Play, ShieldCheck } from 'lucide-vue-next';
import type { Route } from '../../../shared/types';
import { grip } from '../../wall';

defineProps<{
  route: Route;
  checkpointIds: string[];
  minMargin: number;
  error?: string;
}>();
defineEmits<{
  toggle: [holdId: string];
  updateMinMargin: [value: number];
  start: [];
}>();
</script>

<template>
  <section class="console-section medal-setup" aria-label="奖牌赛设置">
    <div class="medal-title"><Medal :size="18" /><h2>攀法奖牌赛</h2></div>
    <p class="medal-help">先选择规定停稳点并设定最低支撑余量；开赛後可在任意四肢接触的稳定姿态停稳登记。</p>

    <div class="setup-block">
      <div class="setup-label"><b>规定停稳点</b><span>已选 {{ checkpointIds.length }} 个 · 也可直接点岩壁</span></div>
      <div class="checkpoint-picker">
        <button v-for="hold in route.holds" :key="hold.id" type="button"
          class="checkpoint-chip" :class="{ selected: checkpointIds.includes(hold.id) }"
          :data-testid="`checkpoint-option-${hold.id}`" :data-hold="hold.id"
          :aria-pressed="checkpointIds.includes(hold.id)"
          :title="grip[hold.kind].name"
          @click="$emit('toggle', hold.id)">
          {{ hold.id }}
        </button>
      </div>
    </div>

    <div class="margin-setup">
      <label for="min-margin-range"><ShieldCheck :size="16" /> 最低支撑余量</label>
      <input id="min-margin-number" class="margin-number" type="number" min="-5" max="12" step="0.5" :value="minMargin"
        aria-label="最低支撑余量数值" data-testid="min-margin-number"
        @input="$emit('updateMinMargin', Number(($event.target as HTMLInputElement).value))" />
      <input id="min-margin-range" type="range" min="-2" max="8" step="0.5" :value="minMargin"
        data-testid="min-margin-input" aria-label="最低支撑余量"
        @input="$emit('updateMinMargin', Number(($event.target as HTMLInputElement).value))" />
      <div class="range-ends"><small>−2</small><small>8</small></div>
    </div>

    <p v-if="error" class="action-warning" role="alert">{{ error }}</p>
    <button class="execute medal-start" type="button" data-testid="start-medal"
      :disabled="checkpointIds.length === 0" @click="$emit('start')">
      开赛并锁定设置 <Play :size="17" />
    </button>
  </section>
</template>
