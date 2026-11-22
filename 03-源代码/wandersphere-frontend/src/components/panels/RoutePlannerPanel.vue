<template>
  <Transition name="left-slide">
    <aside v-if="visible" class="route-panel glass-panel soft-scroll">
      <div class="rp-head">
        <div>
          <h3>✈ 漫游航线</h3>
          <span class="rp-sub">{{ stops.length }} 站 · {{ totalKm.toLocaleString() }} km</span>
        </div>
        <button class="close-btn" type="button" @click="emit('close')">✕</button>
      </div>

      <div v-if="stops.length === 0" class="rp-empty">
        <p>暂未加入航线坐标</p>
      </div>

      <div v-else class="rp-list soft-scroll">
        <div v-for="(stop, idx) in stops" :key="stop.id" class="rp-stop-item">
          <div class="stop-index">{{ idx + 1 }}</div>
          <div class="stop-info" @click="emit('focus-stop', stop)">
            <div class="stop-name">{{ stop.name }}</div>
            <div class="stop-meta">
              {{ stop.country }}
              <span v-if="idx > 0 && stop.segmentKm"> · 距上一站 {{ stop.segmentKm.toLocaleString() }} km</span>
            </div>
          </div>
          <button class="stop-del" type="button" title="移除此站" @click="emit('remove-stop', stop.id)">✕</button>
        </div>
      </div>

      <div v-if="stops.length > 0" class="rp-footer">
        <div class="rp-btn-row">
          <button class="glass-btn flex-1" type="button" :disabled="stops.length < 2" @click="emit('optimize')">
            🧭 球面顺路优化
          </button>
          <button class="glass-btn" type="button" @click="emit('clear')">清空</button>
        </div>
        <button
          class="glass-btn primary-btn w-full"
          type="button"
          :disabled="stops.length === 0"
          @click="emit('play-tour')"
        >
          {{ tourPlaying ? '⏸ 暂停巡礼播放' : '▶ 沿航线逐站飞跃巡礼' }}
        </button>
      </div>
    </aside>
  </Transition>
</template>

<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  stops: { type: Array, default: () => [] },
  totalKm: { type: Number, default: 0 },
  tourPlaying: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'focus-stop', 'remove-stop', 'optimize', 'clear', 'play-tour'])
</script>

<style scoped>
.route-panel {
  position: fixed;
  top: 74px;
  left: 18px;
  width: 325px;
  max-height: calc(100vh - 150px);
  z-index: 22;
  border-radius: 22px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rp-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.rp-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
}

.rp-sub {
  font-size: 11.5px;
  color: var(--text-muted);
}

.close-btn {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(255, 255, 255, 0.5);
  color: var(--text-secondary);
  cursor: pointer;
}

.rp-empty {
  padding: 16px 8px;
  font-size: 12.5px;
  color: var(--text-secondary);
  text-align: center;
}

.rp-empty .hint {
  font-size: 11.5px;
  color: var(--text-muted);
  line-height: 1.55;
}

.rp-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 310px;
  overflow-y: auto;
  padding-right: 4px;
}

.rp-stop-item {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.48);
  border: 1px solid var(--glass-outline);
  border-radius: 14px;
  padding: 8px 10px;
}

[data-theme='night'] .rp-stop-item {
  background: rgba(255, 255, 255, 0.06);
}

.stop-index {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--accent-primary);
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stop-info {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.stop-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stop-meta {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stop-del {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 12px;
  padding: 4px;
}

.stop-del:hover {
  color: #c85252;
}

.rp-footer {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rp-btn-row {
  display: flex;
  gap: 8px;
}

.flex-1 {
  flex: 1;
}

.w-full {
  width: 100%;
  padding: 10px 14px;
}

.left-slide-enter-active,
.left-slide-leave-active {
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease;
}
.left-slide-enter-from,
.left-slide-leave-to {
  transform: translateX(-28px);
  opacity: 0;
}
</style>
