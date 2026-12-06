<template>
  <Transition name="modal-fade">
    <div v-if="visible" class="modal-backdrop" @click.self="emit('close')">
      <div class="collection-modal glass-panel">
        <div class="modal-header">
          <div>
            <h2>✦ 足迹星球与百处图鉴</h2>
            <p class="modal-sub">
              已点亮 <strong>{{ footprints.length }}</strong> 处坐标
              · 精选收录 <strong>{{ unlockedFlagshipCount }} / {{ landmarks.length }}</strong>
              · 覆盖 <strong>{{ continentCount }}</strong> 大洲
            </p>
          </div>
          <div class="mh-right">
            <div class="mh-seg">
              <button type="button" class="mh-seg-btn" :class="{ active: modalTab === 'stats' }" @click="modalTab = 'stats'">足迹统计</button>
              <button type="button" class="mh-seg-btn" :class="{ active: modalTab === 'atlas' }" @click="modalTab = 'atlas'">风物图鉴</button>
            </div>
            <button class="close-btn" type="button" @click="emit('close')">✕</button>
          </div>
        </div>

        <!-- TAB A: Footprints Continent Analytics (ECharts) -->
        <div v-if="modalTab === 'stats'" class="stats-view soft-scroll">
          <div class="sv-kpis">
            <div class="sv-kpi">
              <span>已点亮总坐标</span>
              <strong class="mono">{{ footprints.length }}</strong>
            </div>
            <div class="sv-kpi">
              <span>已覆盖大洲</span>
              <strong class="mono">{{ continentCount }} / 7</strong>
            </div>
            <div class="sv-kpi">
              <span>传世 SSR / 银辉 SR</span>
              <strong class="mono">{{ unlockedByTier.SSR }} / {{ unlockedByTier.SR }}</strong>
            </div>
          </div>

          <div class="sv-chart-card">
            <div class="sv-card-title">个人足迹大洲分布</div>
            <div ref="continentChartRef" class="sv-chart"></div>
          </div>

          <div class="sv-recent">
            <div class="sv-card-title">已点亮坐标清单（点击直达）</div>
            <div v-if="footprints.length === 0" class="empty-state">尚未点亮足迹，回到地球点击任意地标即可点亮微光。</div>
            <div v-else class="sv-chips">
              <button
                v-for="fp in footprints"
                :key="fp.id"
                type="button"
                class="sv-place-chip"
                @click="flyFromFootprint(fp)"
              >
                <span class="sv-dot"></span>
                <span>{{ fp.name }}</span>
                <small>{{ fp.continent || fp.country }}</small>
              </button>
            </div>
          </div>
        </div>

        <!-- TAB B: Progressive 100-Card Collector Atlas -->
        <template v-else>
        <div class="filter-toolbar">
          <div class="filter-tabs">
            <button
              v-for="tab in filterTabs"
              :key="tab.id"
              type="button"
              class="filter-tab"
              :class="[tab.cls, { active: activeFilter === tab.id }]"
              @click="activeFilter = tab.id"
            >
              <span>{{ tab.label }}</span>
              <span class="tab-count">{{ tab.count }}</span>
            </button>
          </div>

          <div class="filter-search">
            <span class="fs-icon">⌕</span>
            <input
              v-model="searchQuery"
              type="text"
              class="fs-input"
              placeholder="筛选地名、国家或大洲..."
            />
          </div>
        </div>

        <div v-if="filteredLandmarks.length === 0" class="empty-state">
          暂无匹配的风物卡牌，试试切换筛选条件或继续开启卡包吧。
        </div>

        <div v-else class="cards-grid soft-scroll" @scroll="onGridScroll">
          <div v-for="lm in displayedLandmarks" :key="lm.id" class="grid-slot">
            <div v-if="isUnlocked(lm.id)" class="unlocked-wrap">
              <HoloRegionCard
                :place="lm"
                :compact="true"
                :active-style="cardStyleMap[lm.id] || 'watercolor'"
                :note="notesMap[lm.id] || ''"
                @card-click="flyFromCollection(lm)"
              />
              <button class="glass-btn btn-sm slot-fly-btn" type="button" @click="flyFromCollection(lm)">
                <span>飞往此地</span>
                <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 17L17 7M9 7h8v8" />
                </svg>
              </button>
            </div>

            <div v-else class="locked-card" :class="`locked-${lm.rarity}`">
              <div class="locked-top-row">
                <span class="locked-no">#{{ String(lm.cardNo || 0).padStart(3, '0') }}</span>
                <span class="locked-badge" :class="`badge-${lm.rarity}`">{{ lm.rarity }}</span>
              </div>
              <div class="locked-icon">{{ lm.rarity === 'SSR' ? '✧' : lm.rarity === 'SR' ? '✦' : '◇' }}</div>
              <div class="locked-name">{{ lm.name }}</div>
              <div class="locked-region">{{ lm.country }}</div>
              <button class="glass-btn btn-sm mini-explore-btn" type="button" @click="flyFromCollection(lm)">
                <span>探索</span>
              </button>
            </div>
          </div>

          <div v-if="hasMoreCards" class="grid-load-more">
            <button class="glass-btn btn-sm" type="button" @click="loadMoreCards">
              <span>加载更多（剩余 {{ filteredLandmarks.length - displayedLandmarks.length }} 张）</span>
            </button>
          </div>
        </div>
        </template>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { LANDMARKS } from '../../data/landmarks'
import HoloRegionCard from '../gacha/HoloRegionCard.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  footprints: { type: Array, default: () => [] },
  notesMap: { type: Object, default: () => ({}) },
  cardStyleMap: { type: Object, default: () => ({}) }
})

const emit = defineEmits(['close', 'fly-to-place'])

const landmarks = LANDMARKS
const modalTab = ref('stats')
const activeFilter = ref('ALL')
const searchQuery = ref('')
const PAGE_STEP = 12
const visibleLimit = ref(PAGE_STEP)
const continentChartRef = ref(null)
let chartInst = null

const CONTINENT_LIST = ['亚洲', '欧洲', '北美洲', '南美洲', '非洲', '大洋洲', '南极洲']

const continentBreakdown = computed(() => {
  const counts = Object.fromEntries(CONTINENT_LIST.map((c) => [c, 0]))
  props.footprints.forEach((fp) => {
    const c = fp.continent || landmarks.find((l) => l.id === fp.id)?.continent || '亚洲'
    if (counts[c] !== undefined) counts[c]++
  })
  return counts
})

const continentCount = computed(() => Object.values(continentBreakdown.value).filter((v) => v > 0).length)

function renderContinentChart() {
  if (!continentChartRef.value || !props.visible || modalTab.value !== 'stats') return
  if (!chartInst) chartInst = echarts.init(continentChartRef.value)
  const counts = continentBreakdown.value
  chartInst.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 56, right: 24, top: 12, bottom: 24 },
    xAxis: { type: 'value', minInterval: 1, splitLine: { lineStyle: { type: 'dashed', color: 'rgba(128,120,108,0.16)' } }, axisLabel: { fontSize: 11, color: '#7d786f' } },
    yAxis: { type: 'category', data: CONTINENT_LIST, axisTick: { show: false }, axisLabel: { fontSize: 12, color: '#524e47' } },
    series: [
      {
        name: '已点亮坐标',
        type: 'bar',
        barWidth: '52%',
        data: CONTINENT_LIST.map((c) => counts[c]),
        itemStyle: {
          borderRadius: [0, 8, 8, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#c9933c' },
            { offset: 1, color: '#ebd08a' }
          ])
        }
      }
    ]
  })
}

watch([() => props.visible, modalTab, () => props.footprints.length], async () => {
  if (props.visible && modalTab.value === 'stats') {
    await nextTick()
    renderContinentChart()
  } else if (chartInst) {
    chartInst.dispose()
    chartInst = null
  }
})

function flyFromFootprint(fp) {
  const lm = landmarks.find((l) => l.id === fp.id)
  emit('fly-to-place', lm || fp)
  emit('close')
}

onUnmounted(() => {
  chartInst?.dispose()
})

watch([activeFilter, searchQuery, () => props.visible], () => {
  visibleLimit.value = PAGE_STEP
})

const unlockedIds = computed(() => new Set(props.footprints.map((f) => f.id)))
const unlockedFlagshipCount = computed(() => landmarks.filter((l) => unlockedIds.value.has(l.id)).length)

const tierTotals = computed(() => ({
  SSR: landmarks.filter((l) => l.rarity === 'SSR').length,
  SR: landmarks.filter((l) => l.rarity === 'SR').length,
  R: landmarks.filter((l) => l.rarity === 'R').length
}))

const unlockedByTier = computed(() => ({
  SSR: landmarks.filter((l) => l.rarity === 'SSR' && unlockedIds.value.has(l.id)).length,
  SR: landmarks.filter((l) => l.rarity === 'SR' && unlockedIds.value.has(l.id)).length,
  R: landmarks.filter((l) => l.rarity === 'R' && unlockedIds.value.has(l.id)).length
}))

const filterTabs = computed(() => [
  { id: 'ALL', label: '全部', count: landmarks.length, cls: '' },
  { id: 'UNLOCKED', label: '已解锁', count: unlockedFlagshipCount.value, cls: 'tab-unlocked' },
  { id: 'SSR', label: 'SSR', count: tierTotals.value.SSR, cls: 'tab-ssr' },
  { id: 'SR', label: 'SR', count: tierTotals.value.SR, cls: 'tab-sr' },
  { id: 'R', label: 'R', count: tierTotals.value.R, cls: 'tab-r' }
])

const filteredLandmarks = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return landmarks.filter((lm) => {
    if (activeFilter.value === 'UNLOCKED' && !unlockedIds.value.has(lm.id)) return false
    if (activeFilter.value === 'SSR' && lm.rarity !== 'SSR') return false
    if (activeFilter.value === 'SR' && lm.rarity !== 'SR') return false
    if (activeFilter.value === 'R' && lm.rarity !== 'R') return false
    if (!q) return true
    return (
      lm.name.toLowerCase().includes(q) ||
      lm.enName.toLowerCase().includes(q) ||
      lm.country.toLowerCase().includes(q) ||
      (lm.continent || '').toLowerCase().includes(q) ||
      (lm.tags || []).some((t) => t.toLowerCase().includes(q))
    )
  })
})

const displayedLandmarks = computed(() => filteredLandmarks.value.slice(0, visibleLimit.value))
const hasMoreCards = computed(() => displayedLandmarks.value.length < filteredLandmarks.value.length)

function loadMoreCards() {
  visibleLimit.value = Math.min(filteredLandmarks.value.length, visibleLimit.value + PAGE_STEP)
}

function onGridScroll(e) {
  const el = e.target
  if (!el || !hasMoreCards.value) return
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 220) {
    loadMoreCards()
  }
}

function isUnlocked(id) {
  return unlockedIds.value.has(id)
}

function flyFromCollection(lm) {
  emit('fly-to-place', lm)
  emit('close')
}
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 45;
  background: rgba(20, 38, 56, 0.36);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.collection-modal {
  width: 1040px;
  max-width: 96vw;
  max-height: 88vh;
  border-radius: 26px;
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mh-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mh-seg {
  display: flex;
  padding: 3px;
  border-radius: 999px;
  background: rgba(128, 120, 108, 0.12);
}

.mh-seg-btn {
  border: none;
  background: transparent;
  padding: 5px 13px;
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
}

.mh-seg-btn.active {
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.stats-view {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sv-kpis {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.sv-kpi {
  padding: 16px 18px;
  border-radius: 18px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sv-kpi span {
  font-size: 12px;
  color: var(--text-muted);
}

.sv-kpi strong {
  font-size: 24px;
  color: var(--text-primary);
}

.sv-chart-card,
.sv-recent {
  padding: 16px 18px;
  border-radius: 18px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
}

.sv-card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.sv-chart {
  width: 100%;
  height: 220px;
}

.sv-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.sv-place-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12.5px;
  cursor: pointer;
}

.sv-place-chip:hover {
  border-color: var(--accent-primary);
}

.sv-place-chip small {
  color: var(--text-muted);
  font-size: 11px;
}

.sv-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent-primary);
}

.mono {
  font-family: var(--font-mono);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.modal-header h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 800;
}

.modal-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(255, 255, 255, 0.55);
  color: var(--text-primary);
  cursor: pointer;
}

.filter-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.filter-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 99px;
  border: 1px solid rgba(118, 146, 174, 0.25);
  background: rgba(255, 255, 255, 0.45);
  color: var(--text-secondary);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;
}

.filter-tab:hover {
  background: rgba(255, 255, 255, 0.78);
  color: var(--text-primary);
}

.filter-tab.active {
  background: var(--accent-primary);
  border-color: var(--accent-primary);
  color: #ffffff;
}

.filter-tab.tab-ssr.active {
  background: linear-gradient(135deg, #d7a338, #b8811c);
  border-color: #c28e26;
}

.filter-tab.tab-sr.active {
  background: linear-gradient(135deg, #2d7db8, #4b61c2);
  border-color: #3672b8;
}

.tab-count {
  font-family: var(--font-mono);
  font-size: 11px;
  opacity: 0.85;
}

.filter-search {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 99px;
  border: 1px solid rgba(118, 146, 174, 0.28);
  background: rgba(255, 255, 255, 0.56);
  min-width: 210px;
}

.fs-icon {
  font-size: 13px;
  color: var(--text-muted);
}

.fs-input {
  border: none;
  outline: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-primary);
  width: 100%;
}

.empty-state {
  padding: 46px 16px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
  gap: 16px;
  overflow-y: auto;
  padding: 4px 6px 8px 2px;
}

.grid-load-more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 8px 0 4px;
}

.unlocked-wrap {
  position: relative;
}

.slot-fly-btn {
  position: absolute;
  bottom: 12px;
  right: 12px;
  z-index: 15;
  height: 28px;
  padding: 0 11px;
  font-size: 11px;
  gap: 4px;
}

.locked-card {
  position: relative;
  height: 318px;
  border-radius: 20px;
  border: 1.5px dashed rgba(118, 146, 174, 0.35);
  background: rgba(255, 255, 255, 0.38);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 18px;
  text-align: center;
}

.locked-card.locked-SSR {
  border-color: rgba(206, 156, 52, 0.45);
  background: linear-gradient(160deg, rgba(255, 248, 226, 0.52), rgba(255, 255, 255, 0.34));
}

.locked-card.locked-SR {
  border-color: rgba(74, 142, 206, 0.42);
  background: linear-gradient(160deg, rgba(232, 245, 255, 0.52), rgba(255, 255, 255, 0.34));
}

.locked-top-row {
  position: absolute;
  top: 14px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.locked-no {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.locked-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 9px;
  border-radius: 99px;
  background: rgba(120, 145, 170, 0.15);
  color: var(--text-muted);
}

.locked-badge.badge-SSR {
  background: rgba(217, 164, 65, 0.22);
  color: #8f6212;
}

.locked-badge.badge-SR {
  background: rgba(58, 134, 204, 0.20);
  color: #1f5c94;
}

.locked-icon {
  font-size: 30px;
  color: var(--text-muted);
  opacity: 0.58;
}

.locked-SSR .locked-icon {
  color: #c58f24;
  opacity: 0.78;
}

.locked-SR .locked-icon {
  color: #367dbd;
  opacity: 0.75;
}

.locked-name {
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-primary);
}

.locked-region {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px;
}

.mini-explore-btn {
  font-size: 12px;
  padding: 6px 14px;
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.28s ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
