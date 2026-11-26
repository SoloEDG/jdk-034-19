<script setup lang="ts">
import { computed } from 'vue';
import { Activity, ChevronRight, Mountain, Target } from 'lucide-vue-next';
import { RouteList, WallBoard } from '../features/wall';
import { ClimberPose, LimbControls, limbNames } from '../features/limbs';
import { StaminaGauge } from '../features/stamina';
import { ActionPanel } from '../features/actions';
import { AttemptList, AttemptReview } from '../features/records';
import { MedalBoard, MedalReview, MedalSetup, RegistrationPanel } from '../features/medals';
import { useChallenge } from './useChallenge';

const {
  routeId, route, shownRoute, shownContacts, selected, shownStates, shownBalance, shownLoad, targetMark, locked,
  remaining, max, preview, result, target, moves, attempts, active, frame, step, stored,
  mode, medalEvent, draftCheckpointIds, draftMinMargin, registrations, registerError, pendingFinish,
  checkpointStatus, liveEligibility, boardConfig, medalGroups, eventAttempts, classicAttempts, activeReview,
  restart, chooseRoute, setMode, toggleDraftCheckpoint, startMedal, editMedalSetup,
  registerHere, confirmMedalFinish, chooseLimb, chooseHold, execute,
  openRecord, closeReview, inspectRegistration, jumpFrame,
} = useChallenge();

const caption = computed(() => {
  if (mode.value === 'medal' && !medalEvent.value && !active.value) return '奖牌赛设置 · 点选岩壁岩点作为规定停稳点';
  if (pendingFinish.value) return '已到终点 · 请完成停稳登记后确认放榜';
  return active.value ? '历史记录 · 第 ' + (step.value + 1) + ' 步'
    : result.value === 'success' ? '完攀 · ' + moves.value.length + ' 步'
      : result.value === 'fall' ? '坠落 · 可从挑战记录回看'
        : limbNames[selected.value] + ' · ' + moves.value.length + ' 步';
});

const checkpointBadges = computed(() => {
  const ids = active.value?.config?.checkpointIds
    ?? medalEvent.value?.checkpointIds
    ?? (mode.value === 'medal' ? draftCheckpointIds.value : []);
  return Object.fromEntries(ids.map((id, index) => [id, String(index + 1)]));
});
</script>

<template>
  <header class="masthead">
    <div class="brand"><span class="brand-icon"><Mountain :size="24" /></span><strong>CRUX</strong><span>攀岩路线挑战</span></div>
    <div class="header-controls">
      <div class="mode-switch" role="group" aria-label="比赛模式">
        <button type="button" data-testid="classic-mode" :aria-pressed="mode === 'classic'" :class="{ active: mode === 'classic' }"
          @click="setMode('classic')">普通挑战</button>
        <button type="button" data-testid="medal-mode" :aria-pressed="mode === 'medal'" :class="{ active: mode === 'medal' }"
          @click="setMode('medal')">奖牌赛</button>
      </div>
      <div class="top-status"><i></i> {{ active ? '历史回看' : result === 'success' ? '已完攀' : result === 'fall' ? '已结束' : mode === 'medal' ? '奖牌赛准备/进行中' : '抱石挑战' }}</div>
    </div>
  </header>

  <main class="workspace">
    <div class="dashboard">
      <RouteList :active="routeId" :reviewing="Boolean(active)" @choose="chooseRoute" />
      <WallBoard :route="shownRoute" :states="shownStates" :locked="locked" :caption="caption"
        :badges="checkpointBadges" :legend="mode === 'medal' && (Boolean(medalEvent) || Boolean(active))" @choose="chooseHold" @reset="restart">
        <template #climber>
          <ClimberPose :route="shownRoute" :contacts="shownContacts" :selected="frame?.move.limb ?? selected"
            :attempted="frame?.failure ? frame.move.target : targetMark?.id" />
        </template>
      </WallBoard>
      <aside class="console" aria-label="攀岩控制台">
        <div class="console-head"><Target :size="18" /><b>{{ mode === 'medal' ? '奖牌赛控制台' : '攀岩控制台' }}</b></div>
        <div v-if="frame && active">
          <StaminaGauge :remaining="frame.energyAfter" :max="shownRoute.energy" :pending="0" />
          <AttemptReview :attempt="active" :frame="frame" :step="step" @jump="jumpFrame" @close="closeReview" />
          <MedalReview v-if="active.mode === 'medal'" :attempt="active" :review="activeReview"
            @inspect="inspectRegistration" />
        </div>

        <MedalSetup v-else-if="mode === 'medal' && !medalEvent"
          :route="route" :checkpoint-ids="draftCheckpointIds" :min-margin="draftMinMargin" :error="registerError"
          @toggle="toggleDraftCheckpoint"
          @update-min-margin="draftMinMargin = $event"
          @start="startMedal" />

        <template v-else>
          <StaminaGauge :remaining="remaining" :max="max" :pending="preview?.cost ?? 0" />
          <div class="balance-line"><span><Activity :size="15" /> 当前支撑</span><b>{{ shownBalance.margin }} 余量 / 负荷 {{ shownLoad.staminaCost }}</b></div>
          <RegistrationPanel v-if="mode === 'medal' && medalEvent && liveEligibility"
            :statuses="checkpointStatus" :report="shownLoad" :min-margin="medalEvent.minMargin"
            :registrations="registrations" :eligible="liveEligibility.eligible" :issues="liveEligibility.issues"
            :pending-finish="pendingFinish" :locked="locked" :error="registerError"
            @register="registerHere" @confirm="confirmMedalFinish" @setup="editMedalSetup" />
          <LimbControls :contacts="shownContacts" :selected="selected" :locked="locked || pendingFinish" @choose="chooseLimb" />
          <ActionPanel :preview="preview" :invalid-target="Boolean(target && !preview)" :locked="locked || pendingFinish" @execute="execute" />
          <button v-if="result && !pendingFinish" class="review-button" @click="attempts[0] && openRecord(attempts[0])">
            回看本次挑战 <ChevronRight :size="16" />
          </button>
        </template>
      </aside>
    </div>

    <MedalBoard v-if="mode === 'medal'" :route="route" :event-key="boardConfig?.eventKey ?? null"
      :groups="medalGroups" :attempts="eventAttempts" :classic-count="classicAttempts.length" @open="openRecord" />
    <AttemptList :attempts="classicAttempts" :stored="stored"
      :title="mode === 'medal' ? '普通完攀另榜 · 不进入奖牌赛' : '挑战记录'"
      :empty-text="mode === 'medal' ? '暂无普通完攀；奖牌赛记录见上方奖牌榜' : '还没有完成的尝试'"
      @open="openRecord" />
  </main>
</template>
