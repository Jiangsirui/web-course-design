<template>
  <header class="editorial-nav">
    <!-- Left Zone: Brand + Command-Palette Search -->
    <div class="nav-left">
      <button class="brand-chip glass-pill" type="button" title="重置地球视角" @click="emit('reset-globe')">
        <span class="brand-emblem" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.35" opacity="0.55" />
            <path d="M12 3.2L13.9 10.1L20.8 12L13.9 13.9L12 20.8L10.1 13.9L3.2 12L10.1 10.1Z" fill="currentColor" />
          </svg>
        </span>
        <span class="brand-name">漫游星球</span>
      </button>

      <div class="search-wrap" :class="{ open: dropdownOpen }">
        <div class="search-trigger glass-pill">
          <svg class="s-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4.2-4.2" />
          </svg>
          <input
            ref="searchInputRef"
            v-model="searchText"
            type="text"
            class="s-input"
            placeholder="搜寻全球百处奇观、国家或地貌..."
            @focus="dropdownOpen = true"
            @blur="closeDropdownDelayed"
            @keydown.escape="closeSearch"
          />
          <button v-if="searchText" class="s-clear" type="button" @mousedown.prevent="searchText = ''">✕</button>
          <kbd v-else class="s-kbd">⌘K</kbd>
        </div>

        <Transition name="drop-pop">
          <div v-if="dropdownOpen" class="search-palette glass-panel" @mousedown.prevent>
            <div class="sp-continents">
              <button
                v-for="c in continents"
                :key="c"
                type="button"
                class="sp-chip"
                :class="{ active: activeContinent === c }"
                @click="activeContinent = c"
              >
                {{ c }}
              </button>
            </div>

            <div v-if="filteredLandmarks.length === 0" class="sp-empty">未找到匹配地标，试试直接点击地球任意角落探索。</div>

            <div v-else class="sp-list soft-scroll">
              <button
                v-for="lm in filteredLandmarks"
                :key="lm.id"
                type="button"
                class="sp-item"
                @click="chooseLandmark(lm)"
              >
                <img :src="lm.artworks?.watercolor || lm.artworks?.diorama" :alt="lm.name" class="sp-thumb" />
                <div class="sp-info">
                  <div class="sp-row">
                    <span class="sp-name">{{ lm.name }}</span>
                    <span class="sp-rarity" :class="`r-${lm.rarity}`">{{ lm.rarity }}</span>
                  </div>
                  <div class="sp-sub">{{ lm.country }} · {{ (lm.tags || []).slice(0, 2).join(' / ') }}</div>
                </div>
                <span class="sp-arrow">→</span>
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </div>

    <!-- Center Zone: Clean Editorial View Switcher -->
    <nav class="nav-center glass-pill" aria-label="主功能导航">
      <button
        type="button"
        class="seg-link"
        :class="{ active: activeView === 'explore' }"
        @click="emit('change-view', 'explore')"
      >
        <svg class="seg-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></svg>
        <span>探索地球</span>
      </button>
      <button
        type="button"
        class="seg-link"
        :class="{ active: activeView === 'gallery' }"
        @click="emit('change-view', 'gallery')"
      >
        <svg class="seg-ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M3 15l5-4.5L13 15l3.5-3L21 16" /></svg>
        <span>风物画廊</span>
      </button>
      <button
        type="button"
        class="seg-link"
        :class="{ active: activeView === 'collection' }"
        @click="emit('open-collection')"
      >
        <svg class="seg-ico" viewBox="0 0 24 24"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 16.4l-5.2 2.8 1-5.9-4.3-4.1 5.9-.9L12 3z" /></svg>
        <span>足迹星球</span>
        <span class="seg-count">{{ litCount }}</span>
      </button>
      <button
        v-if="user?.role === 'ADMIN'"
        type="button"
        class="seg-link"
        :class="{ active: activeView === 'admin' }"
        @click="emit('change-view', 'admin')"
      >
        <svg class="seg-ico" viewBox="0 0 24 24"><path d="M12 3l7 4v5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V7l7-4z" /></svg>
        <span>策展后台</span>
      </button>
    </nav>

    <!-- Right Zone: Roam, Route, Sound, Theme, Account -->
    <div class="nav-right">
      <button class="util-pill glass-pill" type="button" title="随机飞跃世界冷门奇观" @click="emit('random-roam')">
        <svg class="u-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" /></svg>
        <span>随心飞跃</span>
      </button>

      <button
        class="util-pill glass-pill"
        :class="{ 'is-active': routeOpen || routeCount > 0 }"
        type="button"
        @click="emit('open-route')"
      >
        <svg class="u-ico" viewBox="0 0 24 24"><path d="M21 3L10 14" /><path d="M21 3l-7 18-4-7-7-4 18-7z" /></svg>
        <span>航线</span>
        <span v-if="routeCount > 0" class="u-badge">{{ routeCount }}</span>
      </button>

      <button
        class="util-icon glass-pill"
        :class="{ 'sound-live': soundOn }"
        type="button"
        :title="soundOn ? '关闭自然声景' : '开启自然伴游声景'"
        @click="emit('toggle-sound')"
      >
        <span v-if="soundOn" class="eq-bars" aria-hidden="true"><i></i><i></i><i></i></span>
        <svg v-else class="u-ico" viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M16 9l5 6M21 9l-5 6" /></svg>
      </button>

      <button
        class="util-icon glass-pill"
        type="button"
        :title="theme === 'day' ? '切换静谧星海夜色' : '切换晨曦美术馆日光'"
        @click="emit('toggle-theme')"
      >
        <svg v-if="theme === 'day'" class="u-ico" viewBox="0 0 24 24"><path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11z" /></svg>
        <svg v-else class="u-ico" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2.5M12 19v2.5M4.5 12H2M22 12h-2.5M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></svg>
      </button>

      <!-- Account / Login Pill -->
      <div class="account-wrap">
        <button
          v-if="!user"
          class="account-login-btn"
          type="button"
          @click="emit('open-auth')"
        >
          <span>登录</span>
        </button>

        <template v-else>
          <button class="account-chip glass-pill" type="button" @click="userMenuOpen = !userMenuOpen">
            <span class="avatar-dot">{{ (user.nickname || user.username || '旅').slice(0, 1) }}</span>
            <span class="account-name">{{ user.nickname || user.username }}</span>
          </button>

          <Transition name="drop-pop">
            <div v-if="userMenuOpen" class="user-menu glass-panel" @mouseleave="userMenuOpen = false">
              <div class="um-head">
                <div class="um-nick">{{ user.nickname }}</div>
                <div class="um-meta">
                  {{ user.role === 'ADMIN' ? '策展管理员' : '漫游旅人' }} · 今日 AI 追问余量 <strong>{{ user.remainingAiQuota ?? 20 }}</strong>
                </div>
              </div>
              <button v-if="user.role === 'ADMIN'" class="um-btn" type="button" @click="userMenuOpen = false; emit('change-view', 'admin')">
                进入策展管理台
              </button>
              <button class="um-btn" type="button" @click="userMenuOpen = false; emit('change-view', 'gallery')">
                逛公共风物画廊
              </button>
              <button class="um-btn danger" type="button" @click="userMenuOpen = false; emit('logout')">
                退出当前账号
              </button>
            </div>
          </Transition>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { LANDMARKS } from '../../data/landmarks'

const props = defineProps({
  theme: { type: String, default: 'day' },
  soundOn: { type: Boolean, default: false },
  litCount: { type: Number, default: 0 },
  routeCount: { type: Number, default: 0 },
  routeOpen: { type: Boolean, default: false },
  activeView: { type: String, default: 'explore' },
  user: { type: Object, default: null }
})

const emit = defineEmits([
  'select-landmark',
  'random-roam',
  'open-collection',
  'open-route',
  'toggle-sound',
  'toggle-theme',
  'reset-globe',
  'change-view',
  'open-auth',
  'logout'
])

const searchInputRef = ref(null)
const searchText = ref('')
const dropdownOpen = ref(false)
const activeContinent = ref('全部')
const userMenuOpen = ref(false)

const continents = ['全部', '亚洲', '欧洲', '北美洲', '南美洲', '非洲', '大洋洲']

const filteredLandmarks = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  return LANDMARKS.filter((l) => {
    if (activeContinent.value !== '全部' && l.continent !== activeContinent.value) return false
    if (!q) return true
    return (
      l.name.toLowerCase().includes(q) ||
      (l.enName || '').toLowerCase().includes(q) ||
      (l.country || '').toLowerCase().includes(q) ||
      (l.continent || '').toLowerCase().includes(q) ||
      (l.rarity || '').toLowerCase() === q ||
      (l.tags || []).some((t) => t.toLowerCase().includes(q))
    )
  }).slice(0, 28)
})

function chooseLandmark(lm) {
  dropdownOpen.value = false
  searchText.value = ''
  emit('select-landmark', lm)
}

function closeSearch() {
  dropdownOpen.value = false
  searchInputRef.value?.blur()
}

function closeDropdownDelayed() {
  setTimeout(() => {
    dropdownOpen.value = false
  }, 150)
}

function onGlobalKeydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    dropdownOpen.value = true
    searchInputRef.value?.focus()
  }
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onUnmounted(() => window.removeEventListener('keydown', onGlobalKeydown))
</script>

<style scoped>
.editorial-nav {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  padding: 14px 20px;
  pointer-events: none;
}

.nav-left,
.nav-center,
.nav-right {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.nav-left {
  justify-self: start;
}

.nav-center {
  justify-self: center;
  padding: 4px;
  border-radius: 999px;
  gap: 3px;
}

.nav-right {
  justify-self: end;
}

/* Brand */
.brand-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 15px 0 11px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  color: var(--text-primary);
}

.brand-emblem {
  width: 20px;
  height: 20px;
  color: var(--accent-primary);
  display: grid;
  place-items: center;
}

.brand-emblem svg {
  width: 19px;
  height: 19px;
}

.brand-name {
  font-family: var(--font-display);
  font-size: 16px;
  letter-spacing: 0.14em;
  line-height: 1;
}

/* Command-Palette Search */
.search-wrap {
  position: relative;
}

.search-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  width: 192px;
  padding: 0 11px;
  border-radius: 999px;
  transition: width 0.28s var(--ease-out-tactile), border-color 0.2s ease;
}

.search-wrap.open .search-trigger {
  width: 256px;
  border-color: rgba(176, 138, 72, 0.42);
}

.s-icon {
  width: 14px;
  height: 14px;
  stroke: var(--text-muted);
  stroke-width: 1.7;
  fill: none;
  flex-shrink: 0;
}

.s-input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12.5px;
}

.s-input::placeholder {
  color: var(--text-muted);
}

.s-kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 2px 5px;
  border-radius: 6px;
  border: 1px solid var(--glass-outline);
  color: var(--text-muted);
  background: rgba(128, 120, 108, 0.08);
  flex-shrink: 0;
}

.s-clear {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 11px;
  padding: 2px;
}

.search-palette {
  position: absolute;
  top: 46px;
  left: 0;
  width: 368px;
  border-radius: 20px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sp-continents {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--glass-outline);
}

.sp-chip {
  border: 1px solid transparent;
  background: rgba(128, 120, 108, 0.08);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11.5px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.sp-chip.active {
  background: var(--text-primary);
  color: var(--studio-cream-hi);
}

.sp-list {
  max-height: 356px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.sp-item {
  width: 100%;
  border: none;
  background: transparent;
  border-radius: 13px;
  padding: 7px 8px;
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  cursor: pointer;
  color: var(--text-primary);
  transition: background 0.16s ease;
}

.sp-item:hover {
  background: rgba(166, 124, 55, 0.10);
}

.sp-thumb {
  width: 42px;
  height: 42px;
  border-radius: 9px;
  object-fit: cover;
  flex-shrink: 0;
}

.sp-info {
  flex: 1;
  min-width: 0;
}

.sp-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.sp-name {
  font-size: 13.5px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sp-rarity {
  font-family: var(--font-mono);
  font-size: 9.5px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
}

.sp-rarity.r-SSR { background: linear-gradient(135deg, #f3cd6e, #d59528); color: #362200; }
.sp-rarity.r-SR { background: linear-gradient(135deg, #c6e2ff, #7eb5f0); color: #102a52; }
.sp-rarity.r-R { background: rgba(154, 108, 66, 0.15); color: #7d4a22; }

.sp-sub {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sp-arrow {
  color: var(--text-muted);
  font-size: 13px;
  opacity: 0;
  transition: opacity 0.16s ease, transform 0.16s ease;
}

.sp-item:hover .sp-arrow {
  opacity: 1;
  transform: translateX(2px);
}

.sp-empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 12.5px;
  color: var(--text-muted);
}

/* Center Segmented Switcher */
.seg-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: all 0.2s ease;
}

[data-theme='night'] .seg-link {
  color: #cbd5e4;
}

.seg-link:hover {
  color: var(--text-primary);
}

.seg-link.active {
  background: linear-gradient(160deg, #25221d 0%, #141210 100%);
  color: #f8f1e2 !important;
  box-shadow: 0 4px 12px -4px rgba(18, 15, 10, 0.45);
}

[data-theme='night'] .seg-link.active {
  background: linear-gradient(145deg, #f3e2bb 0%, #d4b06b 100%);
  color: #161108 !important;
}

.seg-ico {
  width: 14px;
  height: 14px;
  stroke: currentColor;
  stroke-width: 1.65;
  fill: none;
  flex-shrink: 0;
}

.seg-count {
  font-family: var(--font-mono);
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(166, 124, 55, 0.16);
  color: var(--accent-primary);
}

.seg-link.active .seg-count {
  background: rgba(255, 255, 255, 0.16);
  color: inherit;
}

/* Right Utility Pills */
.util-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 38px;
  padding: 0 11px;
  border-radius: 999px;
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}

.util-pill.is-active {
  border-color: rgba(176, 138, 72, 0.45);
  color: var(--accent-primary);
}

.util-icon {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-primary);
  flex-shrink: 0;
  cursor: pointer;
}

.u-ico {
  width: 15px;
  height: 15px;
  stroke: currentColor;
  stroke-width: 1.65;
  stroke-linecap: round;
  stroke-linejoin: round;
  fill: none;
}

.u-badge {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--accent-primary);
  color: #fff;
}

/* Live sound visualizer bars */
.eq-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 13px;
}

.eq-bars i {
  display: block;
  width: 2.5px;
  border-radius: 2px;
  background: var(--accent-primary);
  animation: eqPulse 1s ease-in-out infinite;
}

.eq-bars i:nth-child(1) { height: 6px; animation-delay: 0s; }
.eq-bars i:nth-child(2) { height: 12px; animation-delay: 0.2s; }
.eq-bars i:nth-child(3) { height: 8px; animation-delay: 0.4s; }

@keyframes eqPulse {
  0%, 100% { transform: scaleY(0.45); }
  50% { transform: scaleY(1); }
}

/* Account */
.account-wrap {
  position: relative;
}

.account-login-btn {
  height: 38px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid rgba(255, 245, 220, 0.2);
  background: linear-gradient(160deg, #24211c 0%, #12100e 100%);
  color: #f8f1e2;
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
  cursor: pointer;
  box-shadow: 0 8px 20px -8px rgba(18, 14, 10, 0.45);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.account-login-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 24px -8px rgba(18, 14, 10, 0.55);
}

[data-theme='night'] .account-login-btn {
  background: linear-gradient(145deg, #f3e2bb 0%, #d4b06b 100%);
  color: #161108;
}

.account-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 12px 0 5px;
  border-radius: 999px;
  cursor: pointer;
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.account-name {
  max-width: 82px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.avatar-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, #d8a74c, #996a1c);
  color: #fff;
  font-weight: 700;
  font-size: 12px;
  display: grid;
  place-items: center;
}

.user-menu {
  position: absolute;
  top: 46px;
  right: 0;
  width: 230px;
  border-radius: 18px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.um-head {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--glass-outline);
}

.um-nick {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.um-meta {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 3px;
}

.um-btn {
  border: none;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  cursor: pointer;
}

.um-btn:hover {
  background: rgba(166, 124, 55, 0.12);
}

.um-btn.danger {
  color: #c84b4b;
}

.drop-pop-enter-active,
.drop-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.2s var(--ease-out-tactile);
}
.drop-pop-enter-from,
.drop-pop-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.98);
}

@media (max-width: 1120px) {
  .editorial-nav {
    grid-template-columns: auto 1fr auto;
    padding: 12px 14px;
  }
  .search-trigger {
    width: 155px;
  }
  .util-pill span:not(.u-badge) {
    display: none;
  }
}
</style>
