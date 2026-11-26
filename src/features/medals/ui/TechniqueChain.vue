<script setup lang="ts">
import { computed } from 'vue';
import { CheckCircle2, Link2, XCircle } from 'lucide-vue-next';
import type { TechniqueReport } from '../lib/equivalence';
import { limbNames } from '../../limbs';
import DifferenceCard from './DifferenceCard.vue';

const props = defineProps<{ report: TechniqueReport; title?: string }>();
const uniqueDifferences = computed(() => props.report.differences.filter((difference, index, all) =>
  all.findIndex(item => item.registrationId === difference.registrationId) === index));
</script>

<template>
  <section class="technique-chain" aria-label="等价交换链" data-equivalence-chain data-testid="equivalence-chain">
    <div class="section-heading">
      <h3><Link2 :size="16" /> {{ title ?? '可复核等价交换链' }}</h3>
      <span :class="report.equivalent ? 'chain-ok' : 'chain-bad'">
        {{ report.equivalent ? '同手法' : '不能确认同手法' }}
      </span>
    </div>
    <p class="chain-summary">{{ report.summary }}</p>

    <ol v-if="report.steps.length" class="chain-steps">
      <li v-for="(step, index) in report.steps" :key="index" :class="{ applied: step.applied, blocked: !step.applied }">
        <header>
          <component :is="step.applied ? CheckCircle2 : XCircle" :size="16" />
          <b>{{ step.title }}</b>
        </header>
        <p>
          {{ limbNames[step.probe.left.limb] }}→{{ step.probe.left.target }}
          ⇄ {{ limbNames[step.probe.right.limb] }}→{{ step.probe.right.target }}
        </p>
        <div class="probe-tags">
          <span :class="step.probe.commutable ? 'ok' : 'bad'">{{ step.probe.commutable ? '调序可合法完成' : '调序不合法' }}</span>
          <span :class="step.probe.registrationsPreserved ? 'ok' : 'bad'">
            {{ step.probe.registrationsPreserved ? '登记支撑不变' : '登记支撑改变' }}
          </span>
          <span :class="step.probe.energySame ? 'ok' : 'bad'">体力{{ step.probe.energySame ? '不变' : '改变' }}</span>
          <span :class="step.probe.terminalSame ? 'ok' : 'bad'">终态{{ step.probe.terminalSame ? '相同' : '不同' }}</span>
        </div>
        <DifferenceCard v-for="diff in step.probe.differences" :key="diff.registrationId"
          :difference="diff" :foot-swap="step.probe.footSwap" />
      </li>
    </ol>

    <DifferenceCard v-for="diff in uniqueDifferences"
      :key="'direct-' + diff.registrationId" :difference="diff" />
  </section>
</template>
