<script setup lang="ts">
import { ClipboardCheck, Flag, Scale } from 'lucide-vue-next';
import type { LoadReport, RegistrationRecord } from '../../../shared/types';
import type { CheckpointStatus } from '../lib/checkpoints';
import { limbNames } from '../../limbs';

defineProps<{
  statuses: CheckpointStatus[];
  report: LoadReport;
  minMargin: number;
  registrations: RegistrationRecord[];
  eligible: boolean;
  issues: string[];
  pendingFinish: boolean;
  locked?: boolean;
  error?: string;
}>();
defineEmits<{
  register: [checkpointId: string | null];
  confirm: [];
  setup: [];
}>();

const stateText = {
  registered: '已登记',
  registerable: '可登记',
  reposition: '仍需换位',
} as const;
</script>

<template>
  <section class="console-section registration-panel" aria-label="停稳登记">
    <div class="section-heading registration-heading">
      <h2><ClipboardCheck :size="17" /> 停稳登记</h2>
      <button type="button" class="setup-link" data-testid="edit-medal-setup" @click="$emit('setup')">更改赛场设置</button>
      <span>门槛 {{ minMargin.toFixed(1) }}</span>
    </div>

    <p class="contact-status" :class="report.allContact ? 'ok' : 'bad'" data-contact-status>
      四肢实际接触：{{ report.allContact ? '已满足' : '未满足' }}
    </p>
    <div class="load-summary">
      <div><Scale :size="15" /><span>当前余量</span><b :class="{ short: report.margin < minMargin }">{{ report.margin.toFixed(1) }}</b></div>
      <div><span>登记负荷体力</span><b>−{{ report.staminaCost }}</b></div>
    </div>
    <div class="load-grid" aria-label="四肢负荷">
      <span v-for="limb in (['lh','rh','lf','rf'] as const)" :key="limb">
        <em>{{ limbNames[limb] }}</em>
        <b>{{ report.forces[limb] }}%</b>
        <small>−{{ report.loads[limb] }}</small>
      </span>
    </div>

    <div class="checkpoint-list">
      <button v-for="item in statuses" :key="item.id" type="button"
        class="checkpoint-status" :class="item.state"
        :data-testid="`register-checkpoint-${item.id}`" :data-checkpoint="item.id"
        :disabled="locked || item.state !== 'registerable'"
        :aria-label="`登记停稳点 ${item.id}，${stateText[item.state]}：${item.reason}`"
        @click="$emit('register', item.id)">
        <span class="dot" />
        <b>{{ item.id }}</b>
        <span>{{ stateText[item.state] }}</span>
        <small>{{ item.reason }}</small>
      </button>
    </div>

    <button type="button" class="register-free" data-testid="register-here" :disabled="locked || !eligible"
      :title="issues.join('；')" @click="$emit('register', null)">
      停稳并登记当前姿态（非规定点） · −{{ report.staminaCost }}
    </button>
    <p v-if="issues.length" class="register-hint">{{ issues.join('；') }}</p>
    <p v-if="error" class="action-warning" role="alert">{{ error }}</p>

    <button v-if="pendingFinish" type="button" class="execute confirm-medal" data-testid="confirm-medal"
      :disabled="statuses.some(item => item.state !== 'registered')"
      :title="statuses.some(item => item.state !== 'registered') ? '请先完成所有规定停稳点登记' : '确认登记并放榜'"
      @click="$emit('confirm')">
      <Flag :size="17" /> 确认登记完整并完攀放榜
    </button>
  </section>
</template>
