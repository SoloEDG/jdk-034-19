<script setup lang="ts">
import { computed, ref } from 'vue';
import { Medal, Scale, ShieldQuestion, Trophy } from 'lucide-vue-next';
import type { Attempt, Route } from '../../../shared/types';
import { compareAttempts, type TechniqueReport } from '../lib/equivalence';
import { footSwapExampleReport } from '../lib/example';
import type { MedalTechniqueGroup } from '../lib/board';
import TechniqueChain from './TechniqueChain.vue';

const props = defineProps<{
  route: Route;
  eventKey: string | null;
  groups: MedalTechniqueGroup[];
  attempts: Attempt[];
  classicCount: number;
}>();
defineEmits<{ open: [attempt: Attempt] }>();

const compareA = ref<string>('');
const compareB = ref<string>('');
const comparable = computed(() => props.attempts.filter(item => item.result === 'success' && item.qualified !== false));
const report = computed(() => {
  const a = comparable.value.find(item => item.id === compareA.value);
  const b = comparable.value.find(item => item.id === compareB.value);
  if (!a || !b || a.id === b.id) return null;
  return compareAttempts(a, b, props.route);
});
const exampleReport = ref<TechniqueReport | null>(null);
function showFootSwapExample() {
  exampleReport.value = footSwapExampleReport(props.route);
}

function attemptLabel(item: Attempt) {
  return `${new Date(item.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · ${item.moves.length}步 · 体力${item.remainingEnergy ?? '—'}`;
}
</script>

<template>
  <section class="medal-board" aria-label="攀法奖牌榜" data-medal-board data-testid="medal-board">
    <div class="section-heading medal-board-heading">
      <h2><Trophy :size="18" /> 攀法奖牌榜</h2>
      <span>{{ groups.length }} 个确认手法组 · 普通完攀 {{ classicCount }} 条另榜记录</span>
    </div>
    <p class="board-separation">本榜只统计带停稳登记的奖牌赛记录；没有登记的普通完攀不会混入。奖牌按复核确认后的手法组发放，同组不重复发牌。</p>

    <div v-if="!eventKey" class="empty">请先选择规定停稳点并开赛。</div>
    <div v-else-if="!attempts.length" class="empty">本场还没有奖牌赛记录。完攀并完成停稳登记后，可在此复核等价交换链。</div>

    <div v-else class="medal-layout">
      <div class="group-list">
        <article v-for="group in groups" :key="group.id" class="medal-group" :data-tier="group.tier"
          data-testid="technique-group" :data-group-id="group.id">
          <header>
            <span class="medal-emoji" aria-hidden="true">{{ group.medal }}</span>
            <div>
              <b>第 {{ group.rank }} 组 · {{ group.medalLabel }}</b>
              <small>{{ group.attempts.length }} 条互相确认的完攀 · 代表记录 {{ group.representative.moves.length }} 步 / 余体 {{ group.representative.remainingEnergy }}</small>
            </div>
          </header>
          <div class="group-attempts">
            <button v-for="item in group.attempts" :key="item.id" type="button" @click="$emit('open', item)">
              <Medal :size="14" /> {{ attemptLabel(item) }}
            </button>
          </div>
          <details class="chain-details" open>
            <summary>查看可复核的等价交换链与承重差别</summary>
            <TechniqueChain :report="group.bestReport ?? group.selfReport" />
            <button type="button" class="open-full-record" @click="$emit('open', group.representative)">打开完整动作/登记记录</button>
          </details>
        </article>
      </div>

      <aside class="compare-box">
        <h3><Scale :size="16" /> 比对两条完攀</h3>
        <button type="button" class="example-button" data-testid="foot-swap-example" @click="showFootSwapExample">
          预览「可换脚但登记承重改变」示例
        </button>
        <TechniqueChain v-if="exampleReport" :report="exampleReport" title="换脚承重差别示例" />
        <label>记录 A
          <select v-model="compareA" aria-label="选择第一条记录">
            <option value="">请选择</option>
            <option v-for="item in comparable" :key="item.id" :value="item.id">{{ attemptLabel(item) }}</option>
          </select>
        </label>
        <label>记录 B
          <select v-model="compareB" aria-label="选择第二条记录">
            <option value="">请选择</option>
            <option v-for="item in comparable" :key="item.id" :value="item.id">{{ attemptLabel(item) }}</option>
          </select>
        </label>
        <TechniqueChain v-if="report" :report="report" title="两条记录的交换复核" />
        <p v-else class="compare-empty"><ShieldQuestion :size="18" /> 选择两条不同的已登记完攀，复核相邻交换链与承重差别。</p>
      </aside>
    </div>

    <div v-if="attempts.some(item => item.qualified === false || item.result === 'fall')" class="unqualified-list">
      <h3>未完赛 / 缺少登记记录</h3>
      <button v-for="item in attempts.filter(item => item.qualified === false || item.result === 'fall')"
        :key="item.id" type="button" @click="$emit('open', item)">
        <span :class="['outcome', item.result]">{{ item.result === 'success' ? '缺登记' : '坠落' }}</span>
        <b>{{ attemptLabel(item) }}</b>
      </button>
    </div>
  </section>
</template>
