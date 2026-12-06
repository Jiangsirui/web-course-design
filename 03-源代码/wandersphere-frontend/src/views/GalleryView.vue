<template>
  <section class="gallery-page soft-scroll">
    <div class="gallery-container">
      <!-- Editorial Header -->
      <header class="gp-hero">
        <div>
          <button class="back-earth-btn spatial-pill" type="button" @click="$emit('close')">← 返回 3D 地球</button>
          <span class="gp-eyebrow">WANDERSPHERE CURATED GALLERY</span>
          <h1 class="gp-title">公共风物明信片画廊</h1>
          <p class="gp-sub">
            来自全球旅人的双面风物记忆。轻点任意明信片即可翻转阅读手写寄语与实时经纬气象邮戳，并一键飞往该坐标。
          </p>
        </div>
        <div class="gp-stat-pill glass-pill">
          <span class="mono">{{ total }}</span>
          <span>封已收录风物来信</span>
        </div>
      </header>

      <!-- Filter Bar -->
      <div class="gp-filters glass-panel">
        <div class="gf-group">
          <span class="gf-label">大洲</span>
          <div class="gf-pills">
            <button
              v-for="c in continents"
              :key="c"
              type="button"
              class="gf-pill"
              :class="{ active: continent === c }"
              @click="continent = c; loadGallery()"
            >
              {{ c }}
            </button>
          </div>
        </div>
        <div class="gf-group">
          <span class="gf-label">地貌</span>
          <div class="gf-pills">
            <button
              v-for="b in biomes"
              :key="b.id"
              type="button"
              class="gf-pill"
              :class="{ active: biome === b.id }"
              @click="biome = b.id; loadGallery()"
            >
              {{ b.label }}
            </button>
          </div>
        </div>
      </div>

      <!-- Loading / Empty -->
      <div v-if="loading" class="gp-empty">正在陈列风物明信片画廊...</div>
      <div v-else-if="items.length === 0" class="gp-empty">该筛选条件下暂无公开明信片，去探索地球寄出第一封来信吧。</div>

      <!-- Interactive Double-Sided Postcard Grid -->
      <div v-else class="gp-grid">
        <article
          v-for="card in items"
          :key="card.id"
          class="pc-scene"
          @click="toggleFlip(card.id)"
        >
          <div class="pc-flipper" :class="{ 'is-flipped': flippedIds.has(card.id) }">
            <!-- FRONT -->
            <div class="pc-face pc-front">
              <img :src="card.artworkUrl" :alt="card.placeName" class="pc-art" loading="lazy" />
              <div class="pc-scrim"></div>

              <div class="pc-top-meta">
                <span class="pc-continent">{{ card.continent }}</span>
                <span class="pc-flip-hint">点击翻面</span>
              </div>

              <div class="pc-front-foot">
                <div>
                  <h3 class="pc-name">{{ card.placeName }}</h3>
                  <div class="pc-country">{{ card.country }} · by {{ card.authorName }}</div>
                </div>
                <button
                  class="pc-like-btn"
                  :class="{ liked: likedIds.has(card.id) }"
                  type="button"
                  @click.stop="handleLike(card)"
                >
                  <span>♥</span>
                  <span class="mono">{{ card.likeCount || 0 }}</span>
                </button>
              </div>
            </div>

            <!-- BACK -->
            <div class="pc-face pc-back">
              <div class="pcb-inner">
                <div class="pcb-top">
                  <div>
                    <div class="pcb-eyebrow">漫游星球 · POSTCARD</div>
                    <div class="pcb-title">{{ card.placeName }}</div>
                  </div>
                  <div class="pcb-stamp">
                    <div class="pcb-coord mono">{{ card.stamp?.coord || '' }}</div>
                    <div class="pcb-weather">{{ card.stamp?.weather || '' }}</div>
                    <div class="pcb-date mono">{{ card.stamp?.date || '' }}</div>
                  </div>
                </div>

                <p class="pcb-msg">“{{ card.message }}”</p>

                <div class="pcb-foot">
                  <span class="pcb-author">—— {{ card.authorName }}</span>
                  <button class="pcb-fly-btn" type="button" @click.stop="emit('fly-to-place', card)">
                    飞往此地 →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { api } from '../api/client'
import { showToast } from '../stores/appStore'

const props = defineProps({
  user: { type: Object, default: null }
})

const emit = defineEmits(['fly-to-place', 'require-login', 'close'])

const continents = ['全部', '亚洲', '欧洲', '北美洲', '南美洲', '非洲', '大洋洲']
const biomes = [
  { id: 'all', label: '全部地貌' },
  { id: 'karst', label: '峰林山水' },
  { id: 'coast', label: '海岛岸线' },
  { id: 'polar', label: '极地峡湾' },
  { id: 'heritage', label: '古城木构' },
  { id: 'forest', label: '高山林谷' },
  { id: 'desert', label: '沙海高原' }
]

const continent = ref('全部')
const biome = ref('all')
const items = ref([])
const total = ref(0)
const loading = ref(false)
const flippedIds = ref(new Set())
const likedIds = ref(new Set())

async function loadGallery() {
  loading.value = true
  try {
    const res = await api.listGallery({ continent: continent.value, biome: biome.value, page: 1, size: 30 })
    items.value = res?.items || []
    total.value = res?.total || 0
  } catch (err) {
    showToast(err?.message || '加载画廊失败', 'warn')
  } finally {
    loading.value = false
  }
}

function toggleFlip(id) {
  const next = new Set(flippedIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  flippedIds.value = next
}

async function handleLike(card) {
  if (!props.user) {
    emit('require-login')
    return
  }
  if (likedIds.value.has(card.id)) return
  try {
    const res = await api.likePostcard(card.id)
    card.likeCount = res.likeCount
    const next = new Set(likedIds.value)
    next.add(card.id)
    likedIds.value = next
  } catch (err) {
    showToast(err?.message || '点赞失败', 'warn')
  }
}

defineExpose({ reload: loadGallery })

onMounted(loadGallery)
</script>

<style scoped>
.gallery-page {
  position: fixed;
  inset: 0;
  z-index: 20;
  overflow-y: auto;
  padding: 82px 28px 56px;
  background: radial-gradient(120% 90% at 50% 20%, var(--bg-sky-start) 0%, var(--bg-sky-mid) 58%, var(--bg-sky-end) 100%);
}

.gallery-container {
  max-width: 1220px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.gp-hero {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.gp-eyebrow {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--accent-primary);
}

.gp-title {
  margin: 6px 0 6px;
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 400;
  color: var(--text-primary);
}

.gp-sub {
  margin: 0;
  font-size: 13.5px;
  color: var(--text-secondary);
  max-width: 640px;
  line-height: 1.6;
}

.gp-stat-pill {
  padding: 10px 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-secondary);
}

.gp-stat-pill .mono {
  font-size: 20px;
  font-weight: 700;
  color: var(--accent-primary);
}

.gp-filters {
  padding: 14px 18px;
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gf-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.gf-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  width: 34px;
}

.gf-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.gf-pill {
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 12px;
  padding: 5px 12px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.gf-pill.active {
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  border-color: transparent;
}

.gp-empty {
  text-align: center;
  padding: 64px 20px;
  color: var(--text-muted);
  font-size: 14px;
}

.gp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 22px;
}

.pc-scene {
  aspect-ratio: 4 / 3;
  perspective: 1200px;
  cursor: pointer;
}

.pc-flipper {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.72s cubic-bezier(0.22, 1, 0.36, 1);
}

.pc-flipper.is-flipped {
  transform: rotateY(180deg);
}

.pc-face {
  position: absolute;
  inset: 0;
  border-radius: 22px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
  box-shadow: 0 18px 40px -16px rgba(24, 20, 14, 0.28);
}

.pc-front {
  background: #1a1e28;
}

.pc-art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.55s ease;
}

.pc-scene:hover .pc-art {
  transform: scale(1.04);
}

.pc-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(16, 18, 24, 0.28) 0%, transparent 40%, rgba(12, 14, 20, 0.80) 100%);
}

.pc-top-meta {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.pc-continent,
.pc-flip-hint {
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(16, 18, 24, 0.45);
  backdrop-filter: blur(10px);
  color: rgba(255, 255, 255, 0.92);
}

.pc-front-foot {
  position: absolute;
  left: 16px;
  right: 14px;
  bottom: 14px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  color: #fff;
}

.pc-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 400;
}

.pc-country {
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.78);
  margin-top: 2px;
}

.pc-like-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  background: rgba(16, 18, 24, 0.46);
  backdrop-filter: blur(10px);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.pc-like-btn.liked {
  background: rgba(235, 87, 112, 0.88);
  border-color: transparent;
}

/* Back Face */
.pc-back {
  transform: rotateY(180deg);
  background: linear-gradient(160deg, #fcf9f2 0%, #f1e8d6 100%);
  color: #1c1813;
  border: 1px solid rgba(154, 122, 66, 0.28);
}

.pcb-inner {
  height: 100%;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.pcb-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px dashed rgba(154, 122, 66, 0.34);
}

.pcb-eyebrow {
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.14em;
  color: #8f6e3a;
}

.pcb-title {
  font-family: var(--font-display);
  font-size: 20px;
  margin-top: 3px;
}

.pcb-stamp {
  text-align: right;
  font-size: 10px;
  color: #7d5b34;
  line-height: 1.45;
  padding: 5px 8px;
  border: 1px dashed rgba(145, 95, 50, 0.45);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.55);
}

.pcb-msg {
  margin: 0;
  font-family: var(--font-serif-note);
  font-size: 15px;
  line-height: 1.72;
  color: #2b241b;
}

.pcb-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pcb-author {
  font-size: 12px;
  color: #6e604c;
}

.pcb-fly-btn {
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  border: none;
  background: #1b1814;
  color: #f8eed8;
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.mono {
  font-family: var(--font-mono);
}
</style>
