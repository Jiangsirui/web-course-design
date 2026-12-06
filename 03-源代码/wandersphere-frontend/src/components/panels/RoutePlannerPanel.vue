<template>
  <Transition name="left-slide">
    <aside v-if="visible" class="route-drawer spatial-glass">
      <!-- Top Header & Segmented Tabs -->
      <div class="rd-head">
        <div class="rd-tabs">
          <button type="button" class="rd-tab" :class="{ active: activeTab === 'mine' }" @click="activeTab = 'mine'">
            我的航线
            <span v-if="stops.length" class="rd-count">{{ stops.length }}</span>
          </button>
          <button type="button" class="rd-tab" :class="{ active: activeTab === 'official' }" @click="activeTab = 'official'">
            官方巡礼
          </button>
        </div>
        <button class="rd-close" type="button" @click="emit('close')">✕</button>
      </div>

      <!-- TAB 1: MY CUSTOM FLIGHT ROUTE -->
      <template v-if="activeTab === 'mine'">
        <!-- Cloud saved routes strip (when logged in & has routes) -->
        <div v-if="savedRoutes.length > 0" class="saved-strip soft-scroll">
          <button
            v-for="r in savedRoutes"
            :key="r.id"
            type="button"
            class="saved-chip"
            :class="{ active: activeRouteId === r.id }"
            @click="emit('load-saved-route', r)"
          >
            {{ r.title }}
          </button>
        </div>

        <div class="rd-meta-row">
          <input
            v-model="localTitle"
            type="text"
            class="rd-title-input"
            placeholder="为这条漫游航线命名..."
          />
          <span class="rd-km mono">{{ totalKm.toLocaleString() }} km</span>
        </div>

        <div v-if="stops.length === 0" class="rd-empty">
          <div class="empty-ico">✈</div>
          <p class="empty-main">尚未添加航线站点</p>
          <p class="empty-sub">点击地球任意地标加入心愿航线，或切换到「官方巡礼」体验策展专线。</p>
          <button class="empty-cta" type="button" @click="activeTab = 'official'">查看官方主题巡礼 →</button>
        </div>

        <div v-else class="rd-timeline soft-scroll">
          <div v-for="(stop, idx) in stops" :key="`${stop.id}-${idx}`" class="tl-item">
            <div class="tl-rail">
              <span class="tl-num">{{ idx + 1 }}</span>
              <span v-if="idx < stops.length - 1" class="tl-line"></span>
            </div>
            <div class="tl-card" @click="emit('focus-stop', stop)">
              <div class="tl-row">
                <span class="tl-name">{{ stop.name }}</span>
                <button class="tl-del" type="button" title="移除此站" @click.stop="emit('remove-stop', stop.id)">✕</button>
              </div>
              <div class="tl-sub">
                <span>{{ stop.country }}</span>
                <span v-if="idx > 0 && stop.segmentKm" class="tl-seg mono">✈ {{ stop.segmentKm.toLocaleString() }} km</span>
              </div>
              <div v-if="stop.crossContinentTip || stop.remark" class="tl-tip">
                {{ stop.crossContinentTip || stop.remark }}
              </div>
            </div>
          </div>
        </div>

        <div v-if="stops.length > 0" class="rd-footer">
          <div class="rd-btn-grid">
            <button class="rf-btn" type="button" :disabled="stops.length < 2" @click="emit('optimize')">
              球面顺路优化
            </button>
            <button class="rf-btn" type="button" @click="emit('save-cloud', localTitle || '我的全球漫游航线')">
              {{ user ? '保存至云端' : '登录保存' }}
            </button>
            <button class="rf-btn subtle" type="button" @click="emit('clear')">清空</button>
          </div>
          <button class="rf-primary" type="button" @click="emit('play-tour')">
            <span>{{ tourPlaying ? '暂停 3D 航线巡礼' : '开启 3D 航线自动巡礼' }}</span>
          </button>
        </div>
      </template>

      <!-- TAB 2: OFFICIAL CURATED THEME TOURS -->
      <div v-else class="official-list soft-scroll">
        <div v-if="officialRoutes.length === 0" class="rd-empty">
          <p class="empty-sub">正在载入官方精选巡礼路线...</p>
        </div>

        <article v-for="tour in officialRoutes" :key="tour.id" class="tour-card">
          <div class="tour-head">
            <span class="tour-tag">{{ tour.themeTag || '官方策展' }}</span>
            <span class="tour-stats mono">{{ tour.stops?.length || 0 }} 站 · {{ (tour.totalKm || 0).toLocaleString() }} km · {{ tour.daysEst }}天</span>
          </div>
          <h4 class="tour-title">{{ tour.title }}</h4>
          <p class="tour-desc">{{ tour.description }}</p>

          <div class="tour-thumbs">
            <div v-for="st in (tour.stops || []).slice(0, 4)" :key="st.placeId || st.id" class="tt-item">
              <img v-if="st.artwork" :src="st.artwork" :alt="st.name" />
              <span>{{ st.name }}</span>
            </div>
          </div>

          <button class="tour-load-btn" type="button" @click="loadOfficial(tour)">
            载入地球并开启巡礼 →
          </button>
        </article>
      </div>
    </aside>
  </Transition>
</template>

<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  stops: { type: Array, default: () => [] },
  totalKm: { type: Number, default: 0 },
  tourPlaying: { type: Boolean, default: false },
  officialRoutes: { type: Array, default: () => [] },
  savedRoutes: { type: Array, default: () => [] },
  activeRouteId: { type: [Number, String], default: null },
  routeTitle: { type: String, default: '我的漫游航线' },
  user: { type: Object, default: null }
})

const emit = defineEmits([
  'close',
  'focus-stop',
  'remove-stop',
  'optimize',
  'clear',
  'play-tour',
  'save-cloud',
  'load-official-route',
  'load-saved-route'
])

const activeTab = ref('mine')
const localTitle = ref(props.routeTitle)

watch(() => props.routeTitle, (v) => {
  if (v) localTitle.value = v
})

function loadOfficial(tour) {
  emit('load-official-route', tour)
  activeTab.value = 'mine'
}
</script>

<style scoped>
.route-drawer {
  position: fixed;
  top: 66px;
  left: 18px;
  bottom: 88px;
  width: 356px;
  max-width: calc(100vw - 28px);
  z-index: 25;
  border-radius: 26px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}

.rd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rd-tabs {
  display: flex;
  padding: 3px;
  border-radius: 999px;
  background: rgba(128, 120, 108, 0.10);
  gap: 2px;
}

.rd-tab {
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 13px;
  border-radius: 999px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.rd-tab.active {
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.rd-count {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(166, 124, 55, 0.16);
  color: var(--accent-primary);
}

.rd-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 12px;
}

.saved-strip {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.saved-chip {
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg);
  color: var(--text-secondary);
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 999px;
  white-space: nowrap;
  cursor: pointer;
}

.saved-chip.active {
  border-color: var(--accent-primary);
  color: var(--accent-primary);
  background: rgba(166, 124, 55, 0.10);
}

.rd-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--glass-outline);
}

.rd-title-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--font-display);
  font-size: 18px;
  color: var(--text-primary);
  min-width: 0;
}

.rd-km {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--accent-primary);
  white-space: nowrap;
}

.mono {
  font-family: var(--font-mono);
}

.rd-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px 14px;
  gap: 8px;
}

.empty-ico {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: rgba(166, 124, 55, 0.12);
  color: var(--accent-primary);
  display: grid;
  place-items: center;
  font-size: 18px;
}

.empty-main {
  margin: 4px 0 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.empty-sub {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}

.empty-cta {
  margin-top: 6px;
  border: 1px solid rgba(166, 124, 55, 0.35);
  background: rgba(166, 124, 55, 0.10);
  color: var(--accent-primary);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  padding: 7px 14px;
  border-radius: 999px;
  cursor: pointer;
}

.rd-timeline {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  padding-right: 4px;
}

.tl-item {
  display: flex;
  gap: 10px;
}

.tl-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 24px;
  flex-shrink: 0;
}

.tl-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.tl-line {
  flex: 1;
  width: 1.5px;
  margin: 4px 0;
  border-left: 1.5px dashed rgba(166, 124, 55, 0.45);
  min-height: 18px;
}

.tl-card {
  flex: 1;
  margin-bottom: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
  cursor: pointer;
  transition: border-color 0.18s ease, transform 0.18s ease;
}

.tl-card:hover {
  border-color: rgba(166, 124, 55, 0.42);
  transform: translateX(2px);
}

.tl-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tl-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.tl-del {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 11px;
}

.tl-sub {
  margin-top: 3px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--text-muted);
}

.tl-seg {
  color: var(--accent-primary);
  font-weight: 600;
}

.tl-tip {
  margin-top: 6px;
  font-size: 11px;
  color: var(--accent-warm);
  background: rgba(199, 134, 59, 0.10);
  padding: 4px 8px;
  border-radius: 8px;
}

.rd-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--glass-outline);
}

.rd-btn-grid {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 6px;
}

.rf-btn {
  height: 34px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.rf-btn.subtle {
  color: var(--text-muted);
}

.rf-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.rf-primary {
  height: 40px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(160deg, #24211c 0%, #12100e 100%);
  color: #f8f1e2;
  font-family: var(--font-sans);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

[data-theme='night'] .rf-primary {
  background: linear-gradient(145deg, #f3e2bb 0%, #d4b06b 100%);
  color: #161108;
}

/* Official Curated Tours */
.official-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 4px;
}

.tour-card {
  padding: 14px;
  border-radius: 18px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tour-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.tour-tag {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(166, 124, 55, 0.14);
  color: var(--accent-primary);
}

.tour-stats {
  font-size: 10.5px;
  color: var(--text-muted);
}

.tour-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 400;
  color: var(--text-primary);
}

.tour-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.tour-thumbs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}

.tt-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.tt-item img {
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 8px;
}

.tt-item span {
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tour-load-btn {
  margin-top: 2px;
  height: 34px;
  border-radius: 999px;
  border: 1px solid rgba(166, 124, 55, 0.34);
  background: rgba(166, 124, 55, 0.10);
  color: var(--accent-primary);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.tour-load-btn:hover {
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  border-color: transparent;
}

.left-slide-enter-active,
.left-slide-leave-active {
  transition: transform 0.34s var(--ease-out-tactile), opacity 0.28s ease;
}
.left-slide-enter-from,
.left-slide-leave-to {
  transform: translateX(-34px);
  opacity: 0;
}
</style>
