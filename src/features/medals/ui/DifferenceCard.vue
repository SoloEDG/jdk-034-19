<script setup lang="ts">
import { computed } from 'vue';
import { ArrowLeftRight, GitCompareArrows } from 'lucide-vue-next';
import type { RegistrationDifference } from '../lib/equivalence';
import { limbNames } from '../../limbs';
import type { Limb } from '../../../shared/types';

const props = defineProps<{ difference: RegistrationDifference; footSwap?: boolean }>();
const isFootSwap = computed(() => props.footSwap ?? props.difference.footSwap ?? false);
const limbOfHold = (difference: RegistrationDifference, holdId: string) => {
  const entry = (Object.entries(difference.from.contacts) as Array<[Limb, string]>)
    .find(([, id]) => id === holdId);
  return entry ? limbNames[entry[0]] : '';
};
</script>

<template>
  <article class="difference-card" :class="{ 'foot-swap': isFootSwap }"
    data-difference-card data-testid="difference-card" :data-foot-swap="isFootSwap ? 'true' : 'false'">
    <h4><ArrowLeftRight :size="15" /> {{ isFootSwap ? '换脚调序差别' : '交换后登记差别' }}</h4>
    <p class="difference-message">{{ difference.message }}</p>
    <div class="difference-columns">
      <div><span>原登记</span><b>余量 {{ difference.marginFrom.toFixed(1) }}</b><small>承重：{{ difference.bearingFrom.join('、') || '—' }}</small></div>
      <GitCompareArrows :size="18" />
      <div><span>调序后</span><b>余量 {{ difference.marginTo.toFixed(1) }}</b><small>承重：{{ difference.bearingTo.join('、') || '—' }}</small></div>
    </div>
    <table v-if="difference.loadChanges.length" class="load-diff-table">
      <thead><tr><th>支点</th><th>肢体</th><th>负荷变化</th></tr></thead>
      <tbody>
        <tr v-for="change in difference.loadChanges.slice(0, 6)" :key="change.holdId">
          <td><b>{{ change.holdId }}</b></td>
          <td>{{ limbOfHold(difference, change.holdId) }}</td>
          <td :class="{ positive: change.delta > 0, negative: change.delta < 0 }">
            {{ change.from }}% → {{ change.to }}%（{{ change.delta > 0 ? '+' : '' }}{{ change.delta }}）
          </td>
        </tr>
      </tbody>
    </table>
  </article>
</template>
