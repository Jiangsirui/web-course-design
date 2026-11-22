<template>
  <header class="top-nav-wrap">
    <!-- Left brand & quick landmark search pill -->
    <div class="nav-left">
      <div class="brand-pill glass-pill" @click="emit('reset-globe')">
        <span class="brand-star">✦</span>
        <span class="brand-text">WanderSphere</span>
      </div>

      <div class="search-pill glass-pill">
        <span class="search-icon">⌕</span>
        <input
          v-model="searchText"
          type="text"
          class="search-input"
          placeholder="搜索 100 处风物地标..."
          @focus="dropdownOpen = true"
          @blur="closeDropdownDelayed"
        />
        <Transition name="fade-down">
          <div v-if="dropdownOpen && filteredLandmarks.length > 0" class="search-dropdown glass-panel soft-scroll">
            <button
              v-for="lm in filteredLandmarks"
              :key="lm.id"
              class="dropdown-item"
              type="button"
              @mousedown.prevent="chooseLandmark(lm)"
            >
              <span class="item-rarity" :class="`r-${lm.rarity}`">{{ lm.rarity }}</span>
              <div class="item-meta">
                <div class="item-name">{{ lm.name }}</div>
                <div class="item-sub">{{ lm.country }} · {{ lm.tags.slice(0, 2).join(' / ') }}</div>
              </div>
            </button>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Right control dock -->
    <div class="nav-right">
      <button class="glass-btn" type="button" @click="emit('random-roam')">
        🪂 随心飞跃
      </button>
      <button class="glass-btn" type="button" @click="emit('open-collection')">
        ✦ 足迹图鉴 <span class="count-badge">{{ litCount }}</span>
      </button>
      <button class="glass-btn" :class="{ active: routeCount > 0 }" type="button" @click="emit('open-route')">
        ✈ 漫游路线 <span v-if="routeCount > 0" class="count-badge light">{{ routeCount }}</span>
      </button>
      <button class="glass-btn icon-only" type="button" :title="soundOn ? '关闭环境声景' : '开启自然声景'" @click="emit('toggle-sound')">
        {{ soundOn ? '🔊' : '🔇' }}
      </button>
      <button class="glass-btn icon-only" type="button" :title="theme === 'day' ? '切换静谧星海夜色' : '切换晨曦晴空日光'" @click="emit('toggle-theme')">
        {{ theme === 'day' ? '☾' : '☀' }}
      </button>
    </div>
  </header>
</template>

<script setup>
import { computed, ref } from 'vue'
import { LANDMARKS } from '../../data/landmarks'

defineProps({
  theme: { type: String, default: 'day' },
  soundOn: { type: Boolean, default: false },
  litCount: { type: Number, default: 0 },
  routeCount: { type: Number, default: 0 }
})

const emit = defineEmits(['select-landmark', 'random-roam', 'open-collection', 'open-route', 'toggle-sound', 'toggle-theme', 'reset-globe'])

const searchText = ref('')
const dropdownOpen = ref(false)

const filteredLandmarks = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  if (!q) return LANDMARKS.slice(0, 30)
  return LANDMARKS.filter(
    (l) =>
      l.name.toLowerCase().includes(q) ||
      l.enName.toLowerCase().includes(q) ||
      l.country.toLowerCase().includes(q) ||
      (l.continent || '').toLowerCase().includes(q) ||
      (l.rarity || '').toLowerCase() === q ||
      l.tags.some((t) => t.toLowerCase().includes(q))
  ).slice(0, 32)
})

function chooseLandmark(lm) {
  dropdownOpen.value = false
  searchText.value = ''
  emit('select-landmark', lm)
}

function closeDropdownDelayed() {
  setTimeout(() => {
    dropdownOpen.value = false
  }, 180)
}
</script>

<style scoped>
.top-nav-wrap {
  position: fixed;
  top: 16px;
  left: 18px;
  right: 18px;
  z-index: 24;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  pointer-events: none;
}

.nav-left,
.nav-right {
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
  flex-wrap: nowrap;
  min-width: 0;
}

.brand-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 15px;
  border-radius: 999px;
  cursor: pointer;
  flex-shrink: 0;
}

.brand-star {
  color: var(--accent-primary);
  font-size: 14px;
}

.brand-text {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 15px;
  letter-spacing: 0.06em;
}

.search-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: 999px;
  width: 230px;
  flex-shrink: 1;
  min-width: 115px;
}

.search-icon {
  font-size: 15px;
  color: var(--text-muted);
}

.search-input {
  width: 100%;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 12.5px;
  outline: none;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.search-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 295px;
  max-height: 320px;
  overflow-y: auto;
  border-radius: 18px;
  padding: 7px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  z-index: 30;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 12px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease;
}

.dropdown-item:hover {
  background: var(--accent-soft);
}

.item-rarity {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 99px;
  flex-shrink: 0;
}

.r-SSR {
  background: linear-gradient(135deg, #fce7a8, #eab45b);
  color: #4b2d03;
}
.r-SR {
  background: linear-gradient(135deg, #d7efff, #99c4f7);
  color: #16355c;
}
.r-R {
  background: #e1f2eb;
  color: #1e5745;
}

.item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.item-sub {
  font-size: 11px;
  color: var(--text-muted);
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 700;
  background: var(--accent-soft);
  color: var(--accent-primary);
}

.count-badge.light {
  background: rgba(255, 255, 255, 0.25);
  color: #ffffff;
}

.icon-only {
  width: 36px;
  height: 36px;
  padding: 0;
  font-size: 15px;
  flex-shrink: 0;
}

.nav-right .glass-btn {
  white-space: nowrap;
  flex-shrink: 0;
}

@media (max-width: 960px) {
  .top-nav-wrap {
    top: 12px;
    left: 12px;
    right: 12px;
    gap: 6px;
  }
  .brand-text {
    display: none;
  }
  .brand-pill {
    padding: 7px 11px;
  }
  .search-pill {
    width: 125px;
    padding: 5px 10px;
  }
  .nav-right {
    gap: 5px;
  }
  .nav-right .glass-btn {
    padding: 6px 10px;
    font-size: 12px;
  }
  .icon-only {
    width: 32px;
    height: 32px;
  }
}

.fade-down-enter-active,
.fade-down-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.fade-down-enter-from,
.fade-down-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
