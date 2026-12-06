<template>
  <section class="admin-page soft-scroll">
    <div class="admin-container">
      <header class="ad-head">
        <div>
          <button class="back-earth-btn spatial-pill" type="button" @click="$emit('close')">← 返回 3D 地球</button>
          <span class="ad-eyebrow">CURATOR CONSOLE</span>
          <h1 class="ad-title">星球策展与内容管理台</h1>
        </div>
        <button class="ad-refresh glass-pill" type="button" @click="loadAll">刷新数据</button>
      </header>

      <!-- KPI Strip -->
      <div class="kpi-grid">
        <div class="kpi-card glass-panel">
          <span class="kpi-label">注册旅人</span>
          <strong class="kpi-val mono">{{ stats.userCount ?? 0 }}</strong>
        </div>
        <div class="kpi-card glass-panel">
          <span class="kpi-label">沉淀地理档案</span>
          <strong class="kpi-val mono">{{ stats.placeCount ?? 0 }}</strong>
        </div>
        <div class="kpi-card glass-panel">
          <span class="kpi-label">待审画廊明信片</span>
          <strong class="kpi-val mono accent">{{ stats.pendingPostcards ?? 0 }}</strong>
        </div>
        <div class="kpi-card glass-panel">
          <span class="kpi-label">近 7 日 AI 调用 · 成功率</span>
          <strong class="kpi-val mono">{{ stats.recentAiCalls ?? 0 }} · {{ stats.aiSuccessRate ?? 100 }}%</strong>
        </div>
      </div>

      <!-- 2-Column Main Workspace -->
      <div class="ad-grid">
        <!-- Left: Postcard Moderation Queue -->
        <section class="ad-panel glass-panel">
          <div class="ap-head">
            <h3>明信片投稿审核队列</h3>
            <span class="ap-badge mono">{{ pending.length }} 待审</span>
          </div>

          <div v-if="pending.length === 0" class="ap-empty">当前没有待审核的公开明信片投稿。</div>

          <div v-else class="pending-list">
            <div v-for="item in pending" :key="item.id" class="pend-card">
              <img :src="item.artworkUrl" :alt="item.placeName" class="pend-img" />
              <div class="pend-body">
                <div class="pend-top">
                  <strong>{{ item.placeName }}</strong>
                  <span>{{ item.authorName }} · {{ item.country }}</span>
                </div>
                <p class="pend-msg">“{{ item.message }}”</p>
                <div class="pend-actions">
                  <button class="pa-btn approve" type="button" @click="audit(item.id, 'APPROVED')">通过上线</button>
                  <button class="pa-btn reject" type="button" @click="audit(item.id, 'REJECTED')">驳回投稿</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Right: 7-Day AI Trend Chart + Official Route Creator -->
        <div class="ad-right-col">
          <section class="ad-panel glass-panel">
            <div class="ap-head">
              <h3>近 7 日 AI 文本解说与追问趋势</h3>
            </div>
            <div ref="trendChartRef" class="trend-chart"></div>
          </section>

          <section class="ad-panel glass-panel">
            <div class="ap-head">
              <h3>发布官方主题巡礼专线</h3>
              <span class="ap-badge mono">已有 {{ officialRoutes.length }} 条</span>
            </div>
            <form class="route-form" @submit.prevent="publishOfficial">
              <div class="rf-row">
                <input v-model="newTour.title" type="text" required placeholder="主题巡礼标题（如：丝绸之路古驿巡礼）" />
                <input v-model="newTour.themeTag" type="text" placeholder="标签（如：人文古道）" class="rf-short" />
              </div>
              <textarea v-model="newTour.description" rows="2" placeholder="巡礼路线简介..."></textarea>
              <div class="rf-picker">
                <span class="rf-label">点击添加途径地标（已选 {{ newTour.codes.length }} 站）：</span>
                <div class="rf-chips">
                  <button
                    v-for="lm in sampleLandmarks"
                    :key="lm.id"
                    type="button"
                    class="rf-chip"
                    :class="{ selected: newTour.codes.includes(lm.id) }"
                    @click="toggleTourStop(lm.id)"
                  >
                    {{ lm.name }}
                  </button>
                </div>
              </div>
              <button class="rf-submit" type="submit" :disabled="savingTour || newTour.codes.length < 2">
                {{ savingTour ? '发布中...' : '发布至官方主题巡礼' }}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, reactive, ref } from 'vue'
import * as echarts from 'echarts'
import { api } from '../api/client'
import { LANDMARKS } from '../data/landmarks'
import { showToast } from '../stores/appStore'

const emit = defineEmits(['routes-updated', 'gallery-updated', 'close'])

const stats = ref({})
const pending = ref([])
const officialRoutes = ref([])
const savingTour = ref(false)
const trendChartRef = ref(null)
let chartInst = null

const sampleLandmarks = LANDMARKS.slice(0, 18)
const newTour = reactive({
  title: '',
  themeTag: '全球精选',
  description: '',
  codes: []
})

function toggleTourStop(code) {
  const idx = newTour.codes.indexOf(code)
  if (idx >= 0) newTour.codes.splice(idx, 1)
  else if (newTour.codes.length < 6) newTour.codes.push(code)
}

function renderTrendChart(dailyTrend = []) {
  if (!trendChartRef.value) return
  if (!chartInst) chartInst = echarts.init(trendChartRef.value)
  chartInst.setOption({
    tooltip: { trigger: 'axis' },
    legend: { top: 0, right: 0, textStyle: { fontSize: 11, color: '#7d786f' } },
    grid: { left: 32, right: 16, top: 30, bottom: 24 },
    xAxis: { type: 'category', data: dailyTrend.map((d) => d.date), axisLabel: { fontSize: 10, color: '#7d786f' } },
    yAxis: { type: 'value', axisLabel: { fontSize: 10, color: '#7d786f' }, splitLine: { lineStyle: { type: 'dashed', color: 'rgba(128,120,108,0.14)' } } },
    series: [
      { name: '风物解说', type: 'line', smooth: true, data: dailyTrend.map((d) => d.lore), lineStyle: { color: '#b5802f', width: 2.4 }, itemStyle: { color: '#b5802f' } },
      { name: '用户追问', type: 'bar', barWidth: '38%', data: dailyTrend.map((d) => d.chat), itemStyle: { color: 'rgba(84, 146, 194, 0.55)', borderRadius: [4, 4, 0, 0] } }
    ]
  })
}

async function loadAll() {
  try {
    const [ov, pend, offs] = await Promise.all([
      api.adminOverview(),
      api.listPendingPostcards(),
      api.listOfficialRoutes()
    ])
    stats.value = ov || {}
    pending.value = pend || []
    officialRoutes.value = offs || []
    await nextTick()
    renderTrendChart(ov?.dailyTrend || [])
  } catch (err) {
    showToast(err?.message || '请使用管理员账号登录后访问', 'warn')
  }
}

async function audit(id, status) {
  try {
    await api.auditPostcard(id, { status, remark: status === 'APPROVED' ? '审核通过' : '内容需调整' })
    showToast(status === 'APPROVED' ? '已审核通过并发布至画廊' : '已驳回该投稿', 'success')
    emit('gallery-updated')
    await loadAll()
  } catch (err) {
    showToast(err?.message || '审核失败', 'warn')
  }
}

async function publishOfficial() {
  if (savingTour.value || newTour.codes.length < 2) return
  savingTour.value = true
  try {
    await api.saveOfficialRoute({
      title: newTour.title,
      themeTag: newTour.themeTag,
      description: newTour.description,
      daysEst: newTour.codes.length * 2,
      stops: newTour.codes.map((c) => ({ landmarkCode: c, stayDays: 2 }))
    })
    showToast('新官方主题巡礼专线已发布', 'success')
    newTour.title = ''
    newTour.description = ''
    newTour.codes = []
    emit('routes-updated')
    await loadAll()
  } catch (err) {
    showToast(err?.message || '发布失败', 'warn')
  } finally {
    savingTour.value = false
  }
}

onMounted(loadAll)
onUnmounted(() => chartInst?.dispose())
</script>

<style scoped>
.admin-page {
  position: fixed;
  inset: 0;
  z-index: 20;
  overflow-y: auto;
  padding: 82px 28px 56px;
  background: radial-gradient(120% 90% at 50% 20%, var(--bg-sky-start) 0%, var(--bg-sky-mid) 58%, var(--bg-sky-end) 100%);
}

.admin-container {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.ad-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.ad-eyebrow {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--accent-primary);
}

.ad-title {
  margin: 4px 0 0;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 400;
}

.ad-refresh {
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  color: var(--text-primary);
  cursor: pointer;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.kpi-card {
  padding: 18px 20px;
  border-radius: 20px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kpi-label {
  font-size: 12px;
  color: var(--text-muted);
}

.kpi-val {
  font-size: 26px;
  color: var(--text-primary);
}

.kpi-val.accent {
  color: var(--accent-primary);
}

.ad-grid {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 18px;
  align-items: start;
}

.ad-right-col {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ad-panel {
  padding: 20px;
  border-radius: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ap-head h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 500;
}

.ap-badge {
  font-size: 11px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(166, 124, 55, 0.14);
  color: var(--accent-primary);
}

.ap-empty {
  padding: 32px 12px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.pending-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pend-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 16px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
}

.pend-img {
  width: 82px;
  height: 82px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
}

.pend-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pend-top {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
}

.pend-top span {
  color: var(--text-muted);
  font-size: 11.5px;
}

.pend-msg {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--text-secondary);
}

.pend-actions {
  display: flex;
  gap: 8px;
  margin-top: 2px;
}

.pa-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.pa-btn.approve {
  border: none;
  background: #2e7d5b;
  color: #fff;
}

.pa-btn.reject {
  border: 1px solid rgba(201, 70, 70, 0.35);
  background: transparent;
  color: #c94646;
}

.trend-chart {
  width: 100%;
  height: 185px;
}

.route-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.rf-row {
  display: grid;
  grid-template-columns: 1fr 120px;
  gap: 8px;
}

.route-form input,
.route-form textarea {
  border: 1px solid var(--glass-outline);
  border-radius: 12px;
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  padding: 8px 11px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  outline: none;
}

.rf-label {
  display: block;
  font-size: 11.5px;
  color: var(--text-muted);
  margin-bottom: 6px;
}

.rf-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.rf-chip {
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
}

.rf-chip.selected {
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  border-color: transparent;
}

.rf-submit {
  height: 38px;
  border-radius: 999px;
  border: none;
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.rf-submit:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.mono {
  font-family: var(--font-mono);
}

@media (max-width: 960px) {
  .kpi-grid { grid-template-columns: repeat(2, 1fr); }
  .ad-grid { grid-template-columns: 1fr; }
}
</style>
