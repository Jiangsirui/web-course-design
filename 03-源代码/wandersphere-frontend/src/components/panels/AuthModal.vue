<template>
  <Transition name="modal-fade">
    <div v-if="visible" class="auth-backdrop" @click.self="emit('close')">
      <div class="auth-card glass-panel">
        <button class="auth-close" type="button" @click="emit('close')">✕</button>

        <div class="auth-header">
          <span class="auth-eyebrow">WANDERSPHERE ACCOUNT</span>
          <h2 class="auth-title">{{ mode === 'login' ? '回到你的漫游星球' : '开启云端足迹档案' }}</h2>
          <p class="auth-desc">
            {{ mode === 'login' ? '登录后自动同步本地足迹、云端航线，并解锁 AI 风物追问与画廊投稿。' : '创建你的专属旅人档案，点亮全球每一处心仪坐标。' }}
          </p>
        </div>

        <div class="auth-tabs">
          <button type="button" class="at-btn" :class="{ active: mode === 'login' }" @click="mode = 'login'; errorMsg = ''">账号登录</button>
          <button type="button" class="at-btn" :class="{ active: mode === 'register' }" @click="mode = 'register'; errorMsg = ''">新用户注册</button>
        </div>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <label class="af-field">
            <span>用户名</span>
            <input v-model="username" type="text" required minlength="3" maxlength="32" placeholder="输入用户名（至少3位）" />
          </label>

          <label v-if="mode === 'register'" class="af-field">
            <span>旅人昵称</span>
            <input v-model="nickname" type="text" maxlength="40" placeholder="用于画廊明信片署名（选填）" />
          </label>

          <label class="af-field">
            <span>登录密码</span>
            <input v-model="password" type="password" required minlength="6" placeholder="输入密码（至少6位）" />
          </label>

          <div v-if="errorMsg" class="af-error">{{ errorMsg }}</div>

          <button class="af-submit" type="submit" :disabled="submitting">
            {{ submitting ? '处理中...' : mode === 'login' ? '登录并同步足迹' : '注册并进入星球' }}
          </button>
        </form>

        <!-- Quick Demo Account Pills for instant testing -->
        <div v-if="mode === 'login'" class="demo-bar">
          <span class="demo-label">演示快捷填入：</span>
          <button type="button" class="demo-chip" @click="fillDemo('traveler', '123456')">普通旅人 (traveler)</button>
          <button type="button" class="demo-chip" @click="fillDemo('admin', 'admin123')">策展管理员 (admin)</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref } from 'vue'
import { performLogin, performRegister } from '../../stores/appStore'

const props = defineProps({
  visible: { type: Boolean, default: false },
  guestFootprints: { type: Array, default: () => [] }
})

const emit = defineEmits(['close', 'authenticated'])

const mode = ref('login')
const username = ref('')
const nickname = ref('')
const password = ref('')
const errorMsg = ref('')
const submitting = ref(false)

function fillDemo(u, p) {
  username.value = u
  password.value = p
  errorMsg.value = ''
}

async function handleSubmit() {
  if (submitting.value) return
  errorMsg.value = ''
  submitting.value = true
  try {
    const user = mode.value === 'login'
      ? await performLogin(username.value, password.value, props.guestFootprints)
      : await performRegister(username.value, password.value, nickname.value, props.guestFootprints)
    emit('authenticated', user)
    emit('close')
  } catch (err) {
    errorMsg.value = err?.message || '操作失败，请检查账号密码或后端连接'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.auth-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(16, 14, 12, 0.42);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.auth-card {
  position: relative;
  width: 100%;
  max-width: 400px;
  border-radius: 26px;
  padding: 28px 26px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.auth-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  cursor: pointer;
}

.auth-eyebrow {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.16em;
  color: var(--accent-primary);
}

.auth-title {
  margin: 6px 0 6px;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 400;
  color: var(--text-primary);
}

.auth-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-muted);
}

.auth-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 3px;
  border-radius: 999px;
  background: rgba(128, 120, 108, 0.12);
}

.at-btn {
  border: none;
  background: transparent;
  padding: 7px;
  border-radius: 999px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
}

.at-btn.active {
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.af-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.af-field span {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.af-field input {
  height: 40px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 13px;
  outline: none;
}

.af-field input:focus {
  border-color: var(--accent-primary);
}

.af-error {
  font-size: 12px;
  color: #c94646;
  background: rgba(201, 70, 70, 0.10);
  padding: 8px 11px;
  border-radius: 10px;
}

.af-submit {
  margin-top: 4px;
  height: 42px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(160deg, #24211c 0%, #12100e 100%);
  color: #f8f1e2;
  font-family: var(--font-sans);
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
}

[data-theme='night'] .af-submit {
  background: linear-gradient(145deg, #f3e2bb 0%, #d4b06b 100%);
  color: #161108;
}

.demo-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--glass-outline);
}

.demo-label {
  font-size: 11px;
  color: var(--text-muted);
}

.demo-chip {
  border: 1px solid var(--glass-outline);
  background: var(--glass-bg-strong);
  color: var(--text-secondary);
  font-family: var(--font-sans);
  font-size: 11px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;
}

.demo-chip:hover {
  border-color: var(--accent-primary);
  color: var(--accent-primary);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.22s ease;
}
.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
