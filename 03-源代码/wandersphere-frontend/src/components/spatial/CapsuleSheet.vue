<template>
  <Transition name="cap-pop">
    <div v-if="visible" class="capsule-sheet-wrap" @pointerdown.stop>
      <div class="capsule-sheet spatial-glass">
        <!-- MODE A: READ EXISTING TIME CAPSULE -->
        <template v-if="mode === 'read' && capsule">
          <div class="cs-head">
            <div class="cs-badge" :class="`rule-${ruleKey}`">
              <span>✦</span>
              <span>{{ ruleTitle }}</span>
            </div>
            <button type="button" class="cs-close" @click="$emit('close')">×</button>
          </div>

          <div class="cs-location">
            <div class="cs-place">{{ capsule.placeName }}</div>
            <div class="cs-coord">
              {{ capsule.country }} · {{ fmtCoord(capsule.lat, 'N', 'S') }} {{ fmtCoord(capsule.lng, 'E', 'W') }}
            </div>
          </div>

          <!-- Solar-Gated Lock State (user can scrub Solar Dial OR tap to animate the sun to unlock!) -->
          <div v-if="!unlockEval.unlocked" class="cs-locked-box">
            <div class="lock-orb">◐</div>
            <div class="lock-title">此时空封缄正在等待特定天光</div>
            <p class="lock-desc">{{ unlockEval.hint }}</p>
            <div class="lock-now">当地当前太阳时：{{ unlockEval.solar.localTime }}（{{ unlockEval.solar.phaseLabel }}）</div>
            <button
              type="button"
              class="solar-unlock-btn"
              @click="$emit('align-sun-to-unlock', unlockEval.targetUtc)"
            >
              <span>拨动太阳表冠至{{ ruleKey === 'sunset' ? '暮光日落' : '静谧星夜' }}解锁</span>
            </button>
          </div>

          <!-- Unlocked Poetic Capsule Body -->
          <div v-else class="cs-unlocked-box">
            <div class="cs-stamp-row">
              <span class="stamp-chip">{{ capsule.weatherStamp || '此刻微风' }}</span>
              <span class="stamp-chip">{{ capsule.moodTag || '坐标留声' }}</span>
              <span class="stamp-chip mono">{{ formatDate(capsule.createdAt) }}</span>
            </div>
            <p class="cs-message">“{{ capsule.message }}”</p>
            <div class="cs-author">— {{ capsule.authorName }} 埋藏于此坐标</div>

            <div class="cs-actions">
              <button
                type="button"
                class="resonate-btn"
                :class="{ resonated }"
                @click="handleResonate"
              >
                <span>{{ resonated ? '♥' : '♡' }}</span>
                <span>共鸣 {{ localLikes }}</span>
              </button>
              <button type="button" class="explore-btn" @click="$emit('explore-place', capsule)">
                <span>探索此地风物</span>
              </button>
            </div>
          </div>
        </template>

        <!-- MODE B: BURY NEW GEO TIME CAPSULE -->
        <template v-else-if="mode === 'bury'">
          <div class="cs-head">
            <div class="cs-badge rule-anytime">
              <span>✦</span>
              <span>在此坐标埋下时空胶囊</span>
            </div>
            <button type="button" class="cs-close" @click="$emit('close')">×</button>
          </div>

          <div class="cs-location">
            <div class="cs-place">{{ targetPlace?.name || '当前漫游坐标' }}</div>
            <div class="cs-coord">
              {{ fmtCoord(targetPlace?.lat, 'N', 'S') }} {{ fmtCoord(targetPlace?.lng, 'E', 'W') }} · {{ liveWeatherStamp }}
            </div>
          </div>

          <textarea
            v-model="draftMessage"
            class="bury-textarea"
            rows="3"
            maxlength="200"
            placeholder="写下一句留给这片经纬度的心情、微风或悄悄话，它将化作微光星尘漂浮在地球表面…"
          ></textarea>

          <div v-if="!user" class="guest-row">
            <input
              v-model="guestName"
              type="text"
              maxlength="18"
              class="guest-input"
              placeholder="署名（可选，默认“漂流旅人”）"
            />
          </div>

          <div class="rule-label">开启天光条件</div>
          <div class="rule-pills">
            <button
              v-for="r in RULES"
              :key="r.key"
              type="button"
              class="rule-pill"
              :class="{ active: draftRule === r.key }"
              @click="draftRule = r.key"
            >
              <span>{{ r.icon }}</span>
              <span>{{ r.label }}</span>
            </button>
          </div>

          <div class="cs-actions">
            <button
              type="button"
              class="solar-unlock-btn"
              :disabled="submitting || !draftMessage.trim()"
              @click="handleBurySubmit"
            >
              <span>{{ submitting ? '正在封缄入轨…' : '封缄并埋入地球坐标' }}</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { api } from '../../api/client'
import { evaluateCapsuleUnlock } from '../../utils/astronomy'
import { ambientAudio } from '../../utils/ambientAudio'

const props = defineProps({
  visible: { type: Boolean, default: false },
  mode: { type: String, default: 'read' }, // 'read' | 'bury'
  capsule: { type: Object, default: null },
  targetPlace: { type: Object, default: null },
  solarUtcHour: { type: Number, required: true },
  user: { type: Object, default: null }
})

const emit = defineEmits(['close', 'align-sun-to-unlock', 'explore-place', 'capsule-buried', 'capsule-resonated'])

const RULES = [
  { key: 'ANYTIME', icon: '✦', label: '随时开启' },
  { key: 'SUNSET', icon: '☀', label: '仅当地日落' },
  { key: 'NIGHT', icon: '☾', label: '仅当地星夜' }
]

const draftMessage = ref('')
const draftRule = ref('ANYTIME')
const guestName = ref('')
const submitting = ref(false)
const resonated = ref(false)
const localLikes = ref(0)

const ruleKey = computed(() => String(props.capsule?.unlockRule || 'ANYTIME').toLowerCase())
const ruleTitle = computed(() => {
  if (ruleKey.value === 'sunset') return '日落时空封缄'
  if (ruleKey.value === 'night') return '星夜时空封缄'
  return '地球坐标胶囊'
})

const unlockEval = computed(() => {
  if (!props.capsule) return { unlocked: true, solar: { localTime: '--:--', phaseLabel: '' }, hint: '' }
  return evaluateCapsuleUnlock(props.capsule, props.solarUtcHour)
})

const liveWeatherStamp = computed(() => {
  const p = props.targetPlace
  if (!p) return '此刻微风'
  const temp = p.liveTemp != null ? `${p.liveTemp}°C` : '18°C'
  return `${temp} · ${p.weatherText || '晴朗微风'}`
})

function fmtCoord(v, p, n) {
  const num = Number(v || 0)
  return `${Math.abs(num).toFixed(2)}°${num >= 0 ? p : n}`
}

function formatDate(dt) {
  if (!dt) return '此刻'
  return String(dt).slice(0, 10)
}

watch(
  () => props.capsule,
  (c) => {
    resonated.value = false
    localLikes.value = c?.likeCount ?? 0
  },
  { immediate: true }
)

watch(
  () => unlockEval.value.unlocked,
  (isNowUnlocked, wasUnlocked) => {
    if (props.visible && props.mode === 'read' && isNowUnlocked && wasUnlocked === false) {
      ambientAudio.playCapsuleBloom()
    }
  }
)

async function handleResonate() {
  if (!props.capsule || resonated.value) return
  resonated.value = true
  localLikes.value += 1
  ambientAudio.playCapsuleBloom()
  try {
    const res = await api.resonateCapsule(props.capsule.id)
    if (res?.likeCount != null) localLikes.value = res.likeCount
    emit('capsule-resonated', { id: props.capsule.id, likeCount: localLikes.value })
  } catch {
    // keep optimistic resonance
  }
}

async function handleBurySubmit() {
  if (!draftMessage.value.trim() || submitting.value) return
  submitting.value = true
  try {
    const p = props.targetPlace || { lat: 31.23, lng: 121.47, name: '漫游坐标' }
    const created = await api.buryCapsule({
      lat: p.lat,
      lng: p.lng,
      placeId: p.placeId || null,
      landmarkCode: p.landmarkCode || (p.isFlagship ? p.id : null),
      message: draftMessage.value.trim(),
      unlockRule: draftRule.value,
      weatherStamp: liveWeatherStamp.value,
      moodTag: draftRule.value === 'SUNSET' ? '日落约定' : draftRule.value === 'NIGHT' ? '星夜密语' : '此刻印记',
      guestNickname: guestName.value.trim() || '漂流旅人'
    })
    ambientAudio.playCapsuleBloom()
    draftMessage.value = ''
    draftRule.value = 'ANYTIME'
    emit('capsule-buried', created)
  } catch (err) {
    alert(err?.message || '埋藏胶囊失败，请稍后重试')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.capsule-sheet-wrap {
  position: fixed;
  left: 50%;
  bottom: 92px;
  transform: translateX(-50%);
  z-index: 44;
  width: min(440px, calc(100vw - 28px));
}

.capsule-sheet {
  border-radius: 28px;
  padding: 20px 22px;
  color: var(--text-primary);
}

.cs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.cs-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 12px;
  border-radius: 999px;
}
.cs-badge.rule-anytime {
  background: rgba(74, 148, 180, 0.13);
  color: #2f7390;
  border: 1px solid rgba(74, 148, 180, 0.26);
}
.cs-badge.rule-sunset {
  background: rgba(206, 144, 62, 0.14);
  color: #9e651d;
  border: 1px solid rgba(206, 144, 62, 0.30);
}
.cs-badge.rule-night {
  background: rgba(128, 104, 186, 0.13);
  color: #664c9c;
  border: 1px solid rgba(128, 104, 186, 0.28);
}
[data-theme='night'] .cs-badge.rule-anytime { color: #8ae8ff; }
[data-theme='night'] .cs-badge.rule-sunset { color: #ffd185; }
[data-theme='night'] .cs-badge.rule-night { color: #d8c2ff; }

.cs-close {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  font-size: 16px;
  cursor: pointer;
}

.cs-location {
  margin-bottom: 14px;
}
.cs-place {
  font-family: var(--font-display);
  font-size: 20px;
}
.cs-coord {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
}

/* Locked State */
.cs-locked-box {
  padding: 18px 16px;
  border-radius: 18px;
  background: rgba(148, 163, 184, 0.08);
  border: 1px dashed rgba(255, 210, 130, 0.32);
  text-align: center;
}

.lock-orb {
  font-size: 28px;
  color: #ffd275;
  margin-bottom: 6px;
}
.lock-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
}
.lock-desc {
  margin: 0 0 8px;
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.5;
}
.lock-now {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 14px;
}

/* Unlocked State */
.cs-stamp-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.stamp-chip {
  font-size: 11px;
  color: var(--text-secondary);
  background: rgba(148, 163, 184, 0.12);
  padding: 3px 9px;
  border-radius: 999px;
}
.stamp-chip.mono {
  font-family: var(--font-mono);
}

.cs-message {
  margin: 0 0 10px;
  font-size: 14.5px;
  line-height: 1.72;
  color: var(--text-primary);
}

.cs-author {
  font-size: 12px;
  color: var(--text-muted);
  text-align: right;
  margin-bottom: 14px;
}

.cs-actions {
  display: flex;
  gap: 8px;
}

.resonate-btn,
.explore-btn {
  height: 36px;
  padding: 0 15px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  font-size: 12.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.resonate-btn.resonated {
  background: rgba(244, 114, 182, 0.22);
  border-color: rgba(244, 114, 182, 0.45);
  color: #f9a8d4;
}
.explore-btn {
  flex: 1;
}
.explore-btn:hover {
  background: rgba(148, 163, 184, 0.22);
}

.solar-unlock-btn {
  width: 100%;
  height: 38px;
  border-radius: 999px;
  border: 1px solid rgba(255, 214, 134, 0.44);
  background: linear-gradient(135deg, rgba(246, 189, 86, 0.30), rgba(234, 138, 60, 0.24));
  color: var(--text-primary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}
.solar-unlock-btn:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(246, 189, 86, 0.42), rgba(234, 138, 60, 0.36));
}
.solar-unlock-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Bury Form */
.bury-textarea {
  width: 100%;
  border-radius: 16px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.09);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 13.5px;
  line-height: 1.6;
  padding: 12px 14px;
  resize: none;
  outline: none;
  margin-bottom: 10px;
}
.bury-textarea:focus {
  border-color: rgba(126, 242, 255, 0.45);
}

.guest-row {
  margin-bottom: 10px;
}
.guest-input {
  width: 100%;
  height: 34px;
  border-radius: 12px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.08);
  color: var(--text-primary);
  padding: 0 12px;
  font-size: 12.5px;
  outline: none;
}

.rule-label {
  font-size: 11px;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.rule-pills {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
  margin-bottom: 14px;
}

.rule-pill {
  height: 34px;
  border-radius: 12px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.08);
  color: var(--text-secondary);
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.rule-pill.active {
  color: var(--text-primary);
  background: rgba(255, 210, 117, 0.2);
  border-color: rgba(255, 210, 117, 0.45);
}

.cap-pop-enter-active,
.cap-pop-leave-active {
  transition: opacity 0.25s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
.cap-pop-enter-from,
.cap-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, 20px) scale(0.95);
}
</style>
