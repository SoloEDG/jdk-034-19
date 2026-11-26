<script setup lang="ts">
import { computed } from 'vue';
import { Check, Repeat } from 'lucide-vue-next';
import type { Hold } from '../../../shared/types';
import { grip } from '../lib/holds';

const props = defineProps<{ hold: Hold; state: string; finish: boolean; locked: boolean; badge?: string }>();
defineEmits<{ choose: [id: string] }>();

const outlines = {
  jug: 'M-18 1Q-19-11-6-13L10-11Q23-9 18 4L10 12-9 11Q-18 10-18 1Z',
  edge: 'M-20 3-15-7 9-11 21-4 13 8-15 10Z',
  slope: 'M-21 2Q-10-20 12-10Q25-5 16 8Q2 18-18 9Z',
  step: 'M-15 3-10-8 10-7 15 3 3 10-13 9Z',
};

const flags = computed(() => props.state.split(/\s+/).filter(Boolean));
const has = (name: string) => flags.value.includes(name);
const isTarget = computed(() => has('target'));
const isRegisterable = computed(() => has('registerable'));
const isReposition = computed(() => has('reposition'));
const isRegistered = computed(() => has('registered'));
const isCheckpoint = computed(() => has('checkpoint'));
const markerLabel = computed(() => {
  const status = isRegistered.value ? '已登记'
    : isRegisterable.value ? '可登记'
      : isReposition.value ? '仍需换位'
        : isCheckpoint.value ? '规定停稳点' : '';
  return `岩点 ${props.hold.id} ${grip[props.hold.kind].name}${props.finish ? ' 终点' : ''}${status ? ' ' + status : ''}`;
});
</script>

<template>
  <g :transform="'translate(' + hold.x + ' ' + hold.y + ')'" class="hold"
    :class="[flags, { 'can-register': isRegisterable, 'needs-reposition': isReposition, 'needs-swap': isReposition }]"
    :data-hold="hold.id"
    :data-state="flags[0] ?? 'idle'" :data-registerable="isRegisterable" :data-can-register="isRegisterable"
    :data-reposition="isReposition" :data-needs-reposition="isReposition"
    :data-registered="isRegistered" :data-checkpoint="isCheckpoint"
    :role="locked ? undefined : 'button'" :tabindex="locked ? undefined : 0" :aria-label="markerLabel"
    @click="!locked && $emit('choose', hold.id)" @keydown.enter.prevent="!locked && $emit('choose', hold.id)"
    @keydown.space.prevent="!locked && $emit('choose', hold.id)">
    <circle r="25" fill="transparent" />
    <circle v-if="finish || isTarget || isCheckpoint || isRegisterable" class="hold-ring"
      :r="isCheckpoint ? 27 : 23" />
    <path class="hold-shape" :transform="'rotate(' + hold.angle + ')'" :d="outlines[hold.kind]" />
    <text y="4" class="hold-number">{{ hold.id }}</text>
    <text v-if="finish" y="-28" class="hold-label">终点</text>
    <g v-if="badge" class="checkpoint-order">
      <circle cx="19" cy="-18" r="9" />
      <text x="19" y="-14.5" text-anchor="middle">{{ badge }}</text>
    </g>
    <g v-if="isRegistered" class="hold-status-badge registered-badge" transform="translate(20 -20)">
      <circle r="9" />
      <Check :x="-6" :y="-6" :size="12" stroke-width="3" />
    </g>
    <g v-else-if="isRegisterable" class="hold-status-badge registerable-badge" transform="translate(20 -20)">
      <circle r="9" />
      <Check :x="-6" :y="-6" :size="12" stroke-width="3" />
    </g>
    <g v-else-if="isReposition && isCheckpoint" class="hold-status-badge reposition-badge" transform="translate(20 -20)">
      <circle r="9" />
      <Repeat :x="-6" :y="-6" :size="11" stroke-width="3" />
    </g>
  </g>
</template>
