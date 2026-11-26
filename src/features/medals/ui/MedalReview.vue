<script setup lang="ts">
import { ClipboardList, SearchCode } from 'lucide-vue-next';
import type { Attempt, RegistrationRecord } from '../../../shared/types';
import type { AttemptReview } from '../lib/equivalence';
import { limbNames } from '../../limbs';
import DifferenceCard from './DifferenceCard.vue';

defineProps<{ attempt: Attempt; review: AttemptReview | null }>();
defineEmits<{ inspect: [registration: RegistrationRecord] }>();
</script>

<template>
  <section class="console-section medal-review" aria-label="奖牌登记与交换复核" data-medal-review>
    <div class="section-heading"><h2><ClipboardList :size="17" /> 登记记录</h2><span>{{ attempt.registrations?.length ?? 0 }} 次</span></div>
    <p v-if="attempt.qualified === false" class="action-warning">该记录缺少规定停稳登记，不进入手法组。</p>
    <div v-if="attempt.registrations?.length" class="registration-timeline">
      <button v-for="registration in attempt.registrations" :key="registration.id" type="button"
        @click="$emit('inspect', registration)">
        <b>第 {{ registration.afterMove }} 步后</b>
        <span>{{ registration.checkpointId ? '停稳点 ' + registration.checkpointId : '自由登记' }}</span>
        <small>余量 {{ registration.support.margin.toFixed(1) }} · 负荷 −{{ registration.cost }}</small>
      </button>
    </div>
    <p v-else class="empty">没有停稳登记。</p>

    <template v-if="review">
      <div class="section-heading adjacent-heading">
        <h2><SearchCode :size="17" /> 等价交换链 · 相邻动作复核</h2>
        <span>{{ review.allowedSwaps.length }} 项可交换</span>
      </div>
      <div v-if="!review.adjacent.length" class="empty">只有一个动作，没有相邻动作可交换。</div>
      <div class="probe-list">
        <article v-for="probe in review.adjacent" :key="probe.index" class="probe-item"
          :class="{ changed: probe.commutable && !probe.registrationsPreserved }">
          <header>
            <b>#{{ probe.index + 1 }}⇄#{{ probe.index + 2 }}</b>
            <span>{{ limbNames[probe.left.limb] }}{{ probe.left.target }} / {{ limbNames[probe.right.limb] }}{{ probe.right.target }}</span>
          </header>
          <div class="probe-tags">
            <span :class="probe.commutable ? 'ok' : 'bad'">{{ probe.commutable ? '可交换' : '不可交换' }}</span>
            <span :class="probe.registrationsPreserved ? 'ok' : 'bad'">登记{{ probe.registrationsPreserved ? '不变' : '改变' }}</span>
            <span :class="probe.energySame ? 'ok' : 'bad'">体力{{ probe.energySame ? '不变' : '改变' }}</span>
          </div>
          <DifferenceCard v-for="diff in probe.differences" :key="diff.registrationId"
            :difference="diff" :foot-swap="probe.footSwap" />
          <p v-if="probe.commutable && probe.registrationsPreserved" class="probe-ok-text">
            可作为等价交换链中的一环。
          </p>
          <p v-else-if="!probe.equivalent" class="probe-bad-text">{{ probe.reasons.join('；') }}</p>
        </article>
      </div>
    </template>
  </section>
</template>
