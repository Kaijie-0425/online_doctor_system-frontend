<template>
  <div class="chat-page">
    <el-row :gutter="16" class="chat-layout">
      <!-- 左侧医生列表 -->
      <el-col :xs="24" :sm="8" :md="7" :lg="7">
        <el-card class="panel left-panel" shadow="hover">
          <template #header>
            <div class="panel-header">
              <div class="panel-title">
                <el-icon><User /></el-icon>
                <span>可咨询医生</span>
              </div>
              <el-tag size="small" effect="light" type="info">
                点击开始问诊
              </el-tag>
            </div>
          </template>

          <el-skeleton v-if="loading" :rows="7" animated />
          <div v-else>
            <el-card
              v-for="doc in doctorList"
              :key="doc.id"
              class="doctor-row"
              :class="{ active: String(doc.id) === String(selectedDoctorId) }"
              shadow="never"
              @click="onSelectDoctor(doc)"
            >
              <div class="doctor-row-left">
                <el-avatar :src="doc.avatar" :size="44" class="doc-avatar">
                  {{ doc.name?.slice?.(0, 1) || '医' }}
                </el-avatar>
                <div class="doctor-row-meta">
                  <div class="doctor-row-name">
                    <span>{{ doc.name }}</span>
                    <el-tag v-if="doc.title" size="mini" effect="plain" type="info">{{ doc.title }}</el-tag>
                  </div>
                  <div class="doctor-row-dept">
                    <el-icon class="dept-ico"><OfficeBuilding /></el-icon>
                    <span>{{ doc.department }}</span>
                  </div>
                </div>
              </div>

              <div class="doctor-row-right">
                <el-tag size="mini" :type="doc.online ? 'success' : 'info'" effect="light">
                  {{ doc.online ? '在线' : '稍后可用' }}
                </el-tag>
              </div>
            </el-card>
          </div>
        </el-card>
      </el-col>

      <!-- 右侧聊天舱 -->
      <el-col :xs="24" :sm="16" :md="17" :lg="17">
        <el-card class="panel right-panel" shadow="hover">
          <template #header>
            <div class="panel-header">
              <div class="panel-title">
                <el-icon><ChatLineRound /></el-icon>
                <span>问诊聊天</span>
              </div>
              <div class="status-wrap">
                <el-tag size="small" :type="wsStatusTag.type" effect="light">
                  {{ wsStatusTag.text }}
                </el-tag>
                <el-tag v-if="consultationId" size="small" effect="plain">
                  房间：{{ consultationId }}
                </el-tag>
              </div>
            </div>
          </template>

          <div class="chat-body">
            <el-empty
              v-if="!consultationId"
              class="empty"
              description="请选择左侧医生开始问诊"
            />

            <template v-else>
              <el-scrollbar height="420" class="message-scroll">
                <div class="message-list">
                  <div
                    v-for="m in messageList"
                    :key="m.id"
                    class="message-row"
                    :class="{ me: m.isMe }"
                  >
                    <div class="bubble-wrap">
                      <div class="bubble" :class="m.isMe ? 'bubble-me' : 'bubble-them'">
                        <div class="bubble-content">{{ m.content }}</div>
                        <div class="bubble-meta">
                          <span>{{ m.time }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                <div ref="bottomEl" />
              </el-scrollbar>

              <div class="composer">
                <el-input
                  v-model="draft"
                  :disabled="isSendingOrConnecting"
                  autosize
                  type="textarea"
                  :rows="2"
                  placeholder="输入要发送的文字..."
                  class="composer-input"
                  @keyup.enter.exact="onSend"
                />
                <div class="composer-actions">
                  <el-button
                    type="primary"
                    :disabled="isSendingOrConnecting || !draft.trim()"
                    :loading="sending"
                    @click="onSend"
                  >
                    发送
                  </el-button>
                  <el-button
                    :disabled="isSendingOrConnecting"
                    plain
                    @click="onClearDraft"
                  >
                    清空
                  </el-button>
                </div>
              </div>
            </template>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import request from '@/utils/request'
import { ElMessage } from 'element-plus'
import { User, ChatLineRound, OfficeBuilding } from '@element-plus/icons-vue'

const loading = ref(false)

const doctorList = ref([
  {
    id: 201,
    name: '王医生',
    title: '主任医师',
    department: '全科医学科',
    avatar: '',
    online: true
  },
  {
    id: 202,
    name: '李医生',
    title: '副主任医师',
    department: '心血管内科',
    avatar: '',
    online: true
  },
  {
    id: 203,
    name: '赵医生',
    title: '主治医师',
    department: '内分泌科',
    avatar: '',
    online: false
  },
  {
    id: 204,
    name: '张医生',
    title: '主治医师',
    department: '呼吸内科',
    avatar: '',
    online: true
  }
])

const selectedDoctorId = ref(null)
const selectedDoctor = computed(() => doctorList.value.find((d) => String(d.id) === String(selectedDoctorId.value)) || null)

const consultationId = ref(null)
const messageList = ref([])
const draft = ref('')

const wsRef = ref(null)
const bottomEl = ref(null)

const mySenderId = computed(() => {
  // 后端不一定给出 senderId 的“我的标识”，这里尽量兼容常见字段
  return (
    localStorage.getItem('userId') ||
    localStorage.getItem('uid') ||
    localStorage.getItem('id') ||
    ''
  )
})

const wsStatus = ref('disconnected') // disconnected | connecting | connected | reconnecting
const wsStatusTag = computed(() => {
  if (wsStatus.value === 'connected') return { type: 'success', text: '已连接' }
  if (wsStatus.value === 'reconnecting') return { type: 'warning', text: '重连中' }
  if (wsStatus.value === 'connecting') return { type: 'info', text: '连接中' }
  return { type: 'info', text: '未连接' }
})

const sending = ref(false)
const reconnectTimer = ref(null)
const shouldReconnect = ref(false)
const reconnectAttempts = ref(0)
const manualClose = ref(false)
const sendQueue = ref([])

const isSendingOrConnecting = computed(() => {
  return sending.value || wsStatus.value === 'connecting' || wsStatus.value === 'reconnecting'
})

function formatTime(ts) {
  try {
    const d = ts ? new Date(ts) : new Date()
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }
}

function pushMessage({ content, isMe, time }) {
  const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`
  messageList.value.push({
    id,
    content: String(content ?? '').trim(),
    isMe: Boolean(isMe),
    time: time || formatTime()
  })
}

function normalizeIncoming(payload) {
  // 兼容不同后端返回结构
  const getSenderId = (obj) => obj?.senderId ?? obj?.fromId ?? obj?.sender ?? obj?.userId
  const getContent = (obj) => obj?.content ?? obj?.text ?? obj?.msg ?? obj?.message
  const getTime = (obj) => obj?.time ?? obj?.timestamp ?? obj?.createdAt

  if (!payload) return []

  // 可能是一条消息对象
  if (typeof payload === 'object' && !Array.isArray(payload)) {
    const maybeList = payload.messages ?? payload.list ?? payload.data
    if (Array.isArray(maybeList)) {
      return maybeList
        .map((m) => ({
          senderId: getSenderId(m),
          content: getContent(m),
          time: getTime(m)
        }))
        .filter((m) => String(m.content ?? '').trim().length > 0)
    }
    return [
      {
        senderId: getSenderId(payload),
        content: getContent(payload),
        time: getTime(payload)
      }
    ].filter((m) => String(m.content ?? '').trim().length > 0)
  }

  // 可能是数组
  if (Array.isArray(payload)) {
    return payload
      .map((m) => ({
        senderId: getSenderId(m),
        content: getContent(m),
        time: getTime(m)
      }))
      .filter((m) => String(m.content ?? '').trim().length > 0)
  }

  return []
}

function scrollToBottom() {
  nextTick(() => {
    bottomEl.value?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  })
}

function clearWsAndTimer() {
  shouldReconnect.value = false
  manualClose.value = true
  if (reconnectTimer.value) {
    clearTimeout(reconnectTimer.value)
    reconnectTimer.value = null
  }
  try {
    wsRef.value?.close()
  } catch {}
  wsRef.value = null
}

function scheduleReconnect() {
  if (!shouldReconnect.value || !consultationId.value) return
  if (reconnectAttempts.value >= 8) {
    wsStatus.value = 'disconnected'
    ElMessage.warning('连接已多次尝试仍失败，请稍后再试')
    return
  }

  wsStatus.value = 'reconnecting'
  const attempt = reconnectAttempts.value
  reconnectAttempts.value += 1

  const delay = Math.min(10000, 800 * 2 ** attempt + Math.floor(Math.random() * 200))
  reconnectTimer.value = setTimeout(() => {
    connectWs()
  }, delay)
}

function connectWs() {
  if (!consultationId.value) return
  if (wsRef.value && (wsRef.value.readyState === WebSocket.OPEN || wsRef.value.readyState === WebSocket.CONNECTING)) return

  manualClose.value = false
  wsStatus.value = 'connecting'
  const token = localStorage.getItem('token') || ''
  const wsUrl = 'ws://localhost:8080/api/ws/chat/' + consultationId.value + '/' + token

  let ws = null
  try {
    ws = new WebSocket(wsUrl)
  } catch (e) {
    wsStatus.value = 'disconnected'
    ElMessage.error('WebSocket 创建失败')
    scheduleReconnect()
    return
  }

  wsRef.value = ws

  ws.onopen = () => {
    wsStatus.value = 'connected'
    reconnectAttempts.value = 0
    // 刷新队列消息
    const q = sendQueue.value.splice(0)
    for (const item of q) {
      try {
        wsRef.value?.send(item)
      } catch {}
    }
    scrollToBottom()
  }

  ws.onmessage = (event) => {
    if (!event?.data) return
    try {
      const payload = JSON.parse(event.data)
      const incoming = normalizeIncoming(payload)
      if (incoming.length === 0) return

      for (const msg of incoming) {
        const senderId = msg.senderId
        const isMe = String(senderId ?? '') !== '' ? String(senderId) === String(mySenderId.value) : false
        pushMessage({
          content: msg.content,
          isMe,
          time: msg.time ? formatTime(msg.time) : formatTime()
        })
      }
      scrollToBottom()
    } catch {
      // 后端可能返回纯文本（非 JSON），兜底显示
      pushMessage({
        content: String(event.data),
        isMe: false,
        time: formatTime()
      })
      scrollToBottom()
    }
  }

  ws.onerror = () => {
    // onerror 通常后面会触发 onclose，这里只做轻提示
    if (wsStatus.value !== 'connected') wsStatus.value = 'reconnecting'
  }

  ws.onclose = () => {
    wsRef.value = null
    if (manualClose.value) {
      wsStatus.value = 'disconnected'
      return
    }
    scheduleReconnect()
  }
}

async function onSelectDoctor(doc) {
  if (!doc) return
  if (doc.online === false) {
    ElMessage.warning('该医生当前离线，请选择其他医生')
    return
  }

  // 切换医生：关闭旧链接并重置会话
  clearWsAndTimer()

  selectedDoctorId.value = doc.id
  consultationId.value = null
  messageList.value = []
  draft.value = ''
  shouldReconnect.value = true

  loading.value = true
  try {
    const res = await request.post('/api/consultation/start?doctorId=' + encodeURIComponent(doc.id))
    const cid =
      res?.consultationId ??
      res?.id ??
      res?.roomId ??
      (typeof res === 'string' || typeof res === 'number' ? res : null)

    if (!cid) {
      throw new Error('consultationId 为空')
    }

    consultationId.value = cid

    // 可选：展示一条“系统提示”让演示更像真实产品
    pushMessage({
      content: `已为你创建/获取问诊房间，正在连接中...`,
      isMe: false,
      time: formatTime()
    })

    connectWs()
  } catch (e) {
    wsStatus.value = 'disconnected'
    shouldReconnect.value = false
    ElMessage.warning('咨询房间创建失败，已使用演示模式')

    // 演示模式：给一段模拟消息，让页面可用且不白屏
    consultationId.value = 'demo_' + Date.now()
    pushMessage({ content: '（演示模式）请检查网络与后端 WebSocket 是否已启动。', isMe: false, time: formatTime() })
    pushMessage({ content: '你好！请描述你的症状与持续时间。', isMe: false, time: formatTime(Date.now() + 2000) })
    wsStatus.value = 'disconnected'
  } finally {
    loading.value = false
    scrollToBottom()
  }
}

function onClearDraft() {
  draft.value = ''
}

async function onSend() {
  const text = draft.value.trim()
  if (!text) return
  if (!consultationId.value) return

  // 演示模式下没有真实 ws 时，不发送到后端
  if (!wsRef.value || wsRef.value.readyState !== WebSocket.OPEN) {
    ElMessage.warning('当前连接未就绪，正在重连或等待服务器恢复')
    // 仍允许把消息先显示为“我发的”，以符合聊天体验
    pushMessage({ content: text, isMe: true, time: formatTime() })
    draft.value = ''
    // 尝试排队（如果未来重连成功，会发送）
    try {
      const msg = JSON.stringify({ msgType: 'text', content: text })
      if (sendQueue.value.length > 10) sendQueue.value.shift()
      sendQueue.value.push(msg)
    } catch {}
    scrollToBottom()
    return
  }

  sending.value = true
  try {
    const msg = JSON.stringify({ msgType: 'text', content: text })
    wsRef.value.send(msg)
    pushMessage({ content: text, isMe: true, time: formatTime() })
    draft.value = ''
    scrollToBottom()
  } catch (e) {
    ElMessage.error('发送失败，已尝试重连')
    pushMessage({ content: text, isMe: true, time: formatTime() })
    try {
      const msg = JSON.stringify({ msgType: 'text', content: text })
      if (sendQueue.value.length > 10) sendQueue.value.shift()
      sendQueue.value.push(msg)
    } catch {}
    scheduleReconnect()
  } finally {
    sending.value = false
  }
}

onMounted(() => {
  // 初始状态不建立连接，直到选择医生后才会创建房间+ws
})

onBeforeUnmount(() => {
  clearWsAndTimer()
})
</script>

<style scoped>
.chat-page {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.chat-layout {
  align-items: flex-start;
}

.panel {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  backdrop-filter: blur(6px);
}

.left-panel,
.right-panel {
  background: rgba(255, 255, 255, 0.75);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 900;
  color: #0f172a;
}

.status-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.doctor-row {
  margin-bottom: 10px;
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}
.doctor-row:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.08);
}

.doctor-row.active {
  border-color: rgba(64, 158, 255, 0.35);
  box-shadow: 0 12px 34px rgba(64, 158, 255, 0.15);
}

.doctor-row-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.doc-avatar {
  background: radial-gradient(circle at 30% 30%, rgba(64, 158, 255, 0.45), rgba(64, 158, 255, 0.12));
  font-weight: 900;
  color: #1d4ed8;
}

.doctor-row-meta {
  min-width: 0;
}

.doctor-row-name {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
}

.doctor-row-name > span {
  font-weight: 900;
  color: #0f172a;
  font-size: 14px;
}

.doctor-row-dept {
  margin-top: 5px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
  font-size: 12px;
}

.dept-ico {
  color: #409eff;
}

.doctor-row-right {
  margin-left: auto;
}

.doctor-row :deep(.el-card__body) {
  padding: 12px 12px;
}

.chat-body {
  min-height: 520px;
  display: flex;
  flex-direction: column;
}

.empty {
  margin-top: 10px;
}

.message-scroll {
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.9) 0%, rgba(248, 250, 252, 1) 100%);
}

.message-list {
  padding: 14px 14px 6px;
}

.message-row {
  display: flex;
  justify-content: flex-start;
  margin-bottom: 12px;
}
.message-row.me {
  justify-content: flex-end;
}

.bubble-wrap {
  max-width: 72%;
}

.bubble {
  border-radius: 16px;
  padding: 10px 12px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
  background: #ffffff;
}

.bubble-me {
  background: linear-gradient(180deg, rgba(64, 158, 255, 0.98) 0%, rgba(64, 158, 255, 0.86) 100%);
  border-color: rgba(64, 158, 255, 0.40);
}

.bubble-them {
  background: #ffffff;
}

.bubble-content {
  color: #0f172a;
  white-space: pre-wrap;
  word-break: break-word;
  font-weight: 600;
  line-height: 1.5;
}

.bubble-me .bubble-content {
  color: #ffffff;
}

.bubble-meta {
  margin-top: 6px;
  font-size: 11px;
  color: #94a3b8;
  display: flex;
  justify-content: flex-end;
}
.bubble-me .bubble-meta {
  color: rgba(255, 255, 255, 0.78);
}

.composer {
  margin-top: 12px;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: rgba(255, 255, 255, 0.85);
}

.composer-input :deep(textarea) {
  font-weight: 600;
}

.composer-actions {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
</style>

