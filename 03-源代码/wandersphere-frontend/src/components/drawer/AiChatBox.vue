<template>
  <section class="ai-chat-card">
    <div class="ac-head">
      <div class="ac-title-row">
        <span class="ac-spark">✦</span>
        <span class="ac-title">AI 风物向导</span>
      </div>
      <span v-if="user" class="ac-quota">今日余量 {{ user.remainingAiQuota ?? 20 }}</span>
      <button v-else class="ac-login-link" type="button" @click="emit('require-login')">登录后追问</button>
    </div>

    <!-- Quick inspiration chips -->
    <div class="ac-chips">
      <button
        v-for="q in quickPrompts"
        :key="q"
        type="button"
        class="ac-chip"
        :disabled="streaming"
        @click="sendQuestion(q)"
      >
        {{ q }}
      </button>
    </div>

    <!-- Conversation thread -->
    <div v-if="messages.length > 0" ref="threadRef" class="ac-thread soft-scroll">
      <div v-for="(m, idx) in messages" :key="idx" class="ac-msg" :class="`role-${m.role}`">
        <div class="ac-bubble">
          {{ m.content }}<span v-if="streaming && idx === messages.length - 1 && m.role === 'assistant'" class="ac-cursor"></span>
        </div>
      </div>
    </div>

    <!-- Input bar -->
    <form class="ac-form" @submit.prevent="sendQuestion(inputVal)">
      <input
        v-model="inputVal"
        type="text"
        class="ac-input"
        :disabled="streaming"
        :placeholder="user ? `向导已就绪，追问关于${place.name}的一切...` : '登录后可与 AI 深度追问当地季节、美食与机位'"
      />
      <button class="ac-send" type="submit" :disabled="streaming || !inputVal.trim()">
        <svg viewBox="0 0 24 24"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
      </button>
    </form>
  </section>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import { readSseStream } from '../../api/client'
import { showToast, updateRemainingQuota } from '../../stores/appStore'

const props = defineProps({
  place: { type: Object, required: true },
  user: { type: Object, default: null }
})

const emit = defineEmits(['require-login'])

const inputVal = ref('')
const messages = ref([])
const streaming = ref(false)
const threadRef = ref(null)
let abortCtrl = null

const quickPrompts = ['几月去最舒服？', '建筑有什么讲究？', '几天行程怎么安排？']

watch(() => props.place?.id, () => {
  abortCtrl?.abort()
  streaming.value = false
  messages.value = []
  inputVal.value = ''
})

async function scrollBottom() {
  await nextTick()
  if (threadRef.value) {
    threadRef.value.scrollTop = threadRef.value.scrollHeight
  }
}

async function sendQuestion(rawText) {
  const q = (rawText || '').trim()
  if (!q || streaming.value) return
  if (!props.user) {
    emit('require-login')
    return
  }
  if (!props.place?.placeId) {
    showToast('当前坐标尚未同步至后端档案，请稍后再试', 'warn')
    return
  }

  const history = messages.value.slice(-6).map((m) => ({ role: m.role, content: m.content }))
  messages.value.push({ role: 'user', content: q })
  messages.value.push({ role: 'assistant', content: '' })
  const assistantIdx = messages.value.length - 1
  inputVal.value = ''
  streaming.value = true
  await scrollBottom()

  abortCtrl?.abort()
  abortCtrl = new AbortController()

  await readSseStream('/api/explore/chat/stream', {
    method: 'POST',
    body: {
      placeId: props.place.placeId,
      question: q,
      history
    },
    signal: abortCtrl.signal,
    onChunk: (data) => {
      const delta = typeof data === 'object' ? data.delta || '' : String(data)
      if (delta && messages.value[assistantIdx]) {
        messages.value[assistantIdx].content += delta
        scrollBottom()
      }
    },
    onDone: (data) => {
      if (data && typeof data.remainingQuota === 'number') {
        updateRemainingQuota(data.remainingQuota)
      }
      streaming.value = false
    },
    onError: (err) => {
      streaming.value = false
      if (messages.value[assistantIdx] && !messages.value[assistantIdx].content) {
        messages.value[assistantIdx].content = err?.message || '向导暂时失联，请稍后重试。'
      }
      showToast(err?.message || 'AI 追问暂不可用', 'warn')
    }
  })
}
</script>

<style scoped>
.ai-chat-card {
  border-radius: 16px;
  padding: 13px;
  background: rgba(166, 124, 55, 0.055);
  border: 1px solid var(--glass-outline);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

[data-theme='night'] .ai-chat-card {
  background: rgba(107, 150, 255, 0.06);
}

.ac-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ac-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ac-spark {
  color: var(--accent-primary);
  font-size: 13px;
}

.ac-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.ac-quota {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
}

.ac-login-link {
  border: none;
  background: rgba(166, 124, 55, 0.14);
  color: var(--accent-primary);
  font-family: var(--font-sans);
  font-size: 11px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 999px;
  cursor: pointer;
}

.ac-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ac-chip {
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11.5px;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.ac-chip:hover:not(:disabled) {
  border-color: var(--accent-primary);
  color: var(--text-primary);
}

.ac-thread {
  max-height: 190px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 2px;
}

.ac-msg {
  display: flex;
}

.ac-msg.role-user {
  justify-content: flex-end;
}

.ac-bubble {
  max-width: 88%;
  font-size: 12.5px;
  line-height: 1.62;
  padding: 8px 11px;
  border-radius: 13px;
}

.role-user .ac-bubble {
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  border-bottom-right-radius: 4px;
}

.role-assistant .ac-bubble {
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  border: 1px solid var(--glass-outline);
  border-bottom-left-radius: 4px;
}

.ac-cursor {
  display: inline-block;
  width: 6px;
  height: 12px;
  margin-left: 3px;
  background: var(--accent-primary);
  vertical-align: middle;
  animation: blink 0.8s steps(2) infinite;
}

@keyframes blink {
  0% { opacity: 1; }
  100% { opacity: 0; }
}

.ac-form {
  display: flex;
  align-items: center;
  gap: 6px;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-outline);
  border-radius: 999px;
  padding: 4px 4px 4px 13px;
}

.ac-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  font-family: var(--font-sans);
  font-size: 12.5px;
  color: var(--text-primary);
}

.ac-input::placeholder {
  color: var(--text-muted);
}

.ac-send {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: var(--text-primary);
  color: var(--studio-cream-hi);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.ac-send:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.ac-send svg {
  width: 13px;
  height: 13px;
  stroke: currentColor;
  stroke-width: 1.8;
  fill: none;
}
</style>
