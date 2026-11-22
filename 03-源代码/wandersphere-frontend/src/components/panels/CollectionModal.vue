<template>
  <Transition name="modal-fade">
    <div v-if="visible" class="modal-backdrop" @click.self="emit('close')">
      <div class="collection-modal glass-panel">
        <div class="modal-header">
          <div>
            <h2>✦ 星球风物图鉴</h2>
            <p class="modal-sub">
              已解锁 <strong>{{ unlockedFlagshipCount }} / {{ landmarks.length }}</strong>
              · SSR <strong>{{ unlockedByTier.SSR }} / {{ tierTotals.SSR }}</strong>
              · SR <strong>{{ unlockedByTier.SR }} / {{ tierTotals.SR }}</strong>
              · R <strong>{{ unlockedByTier.R }} / {{ tierTotals.R }}</strong>
            </p>
          </div>
          <button class="close-btn" type="button" @click="emit('close')">✕</button>
        </div>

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

        <div v-else class="cards-grid soft-scroll">
          <div v-for="lm in filteredLandmarks" :key="lm.id" class="grid-slot">
            <div v-if="isUnlocked(lm.id)" class="unlocked-wrap">
              <HoloRegionCard
                :place="lm"
                :compact="true"
                :active-style="cardStyleMap[lm.id] || 'watercolor'"
                :note="notesMap[lm.id] || ''"
                @card-click="flyFromCollection(lm)"
              />
              <button class="slot-fly-btn" type="button" @click="flyFromCollection(lm)">
                飞往此地 ↗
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
              <button class="glass-btn mini-explore-btn" type="button" @click="flyFromCollection(lm)">
                前往探索
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref } from 'vue'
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
const activeFilter = ref('ALL')
const searchQuery = ref('')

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

.unlocked-wrap {
  position: relative;
}

.slot-fly-btn {
  position: absolute;
  bottom: 13px;
  right: 13px;
  z-index: 15;
  border: none;
  background: rgba(255, 255, 255, 0.90);
  color: #1f648a;
  font-size: 11px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 99px;
  cursor: pointer;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.16);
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
