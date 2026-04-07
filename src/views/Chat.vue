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

          <el-skeleton v-if="doctorListLoading" :rows="7" animated />
          <el-empty
            v-else-if="doctorList.length === 0"
            class="left-empty"
            description="暂无可咨询医生"
          />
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
                  {{ (doc.name || doc.username || '医')?.slice?.(0, 1) || '医' }}
                </el-avatar>
                <div class="doctor-row-meta">
                  <div class="doctor-row-name">
                    <span>{{ doc.name || doc.username || '未命名医生' }}</span>
                    <el-tag v-if="doc.title" size="mini" effect="plain" type="info">{{ doc.title }}</el-tag>
                  </div>
                  <div class="doctor-row-dept">
                    <el-icon class="dept-ico"><OfficeBuilding /></el-icon>
                    <span>{{ doc.department || doc.deptName || '—' }}</span>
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
              <div class="panel-title-group">
                <div class="panel-title">
                  <el-icon><ChatLineRound /></el-icon>
                  <span>问诊聊天</span>
                </div>
                <div v-if="selectedDoctor && consultationId" class="doctor-subtitle">
                  正在与 <strong>{{ selectedDoctor.name }}</strong> 医生问诊
                </div>
              </div>
              <div class="status-wrap">
                <el-tag size="small" :type="wsStatusTag.type" effect="light">
                  {{ wsStatusTag.text }}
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

/** 左侧医生列表加载（与问诊创建 loading 分离，避免互相覆盖） */
const doctorListLoading = ref(false)
/** 创建问诊房间 / 切换医生时的加载 */
const consultationLoading = ref(false)

const doctorList = ref([])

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

/**
 * 兼容后端：直接返回数组、或 { data } / { list } / 嵌套在 res.data 内
 */
function extractDoctorListFromResponse(res) {
  if (res == null) return []
  if (Array.isArray(res)) return res
  const inner = res.data !== undefined ? res.data : res
  if (Array.isArray(inner)) return inner
  if (Array.isArray(inner?.list)) return inner.list
  if (Array.isArray(inner?.records)) return inner.records
  if (Array.isArray(inner?.rows)) return inner.rows
  return []
}

function mapDoctorItem(raw) {
  if (!raw || typeof raw !== 'object') return null
  const id = raw.id ?? raw.doctorId
  if (id == null) return null
  return {
    ...raw,
    id,
    name: raw.name ?? raw.username ?? '未命名医生',
    username: raw.username,
    department: raw.department ?? raw.deptName ?? '—',
    deptName: raw.deptName,
    title: raw.title ?? raw.jobTitle ?? '',
    avatar: raw.avatar ?? raw.avatarUrl ?? '',
    online: raw.online !== undefined ? Boolean(raw.online) : true
  }
}

async function fetchDoctorList() {
  doctorListLoading.value = true
  try {
    const res = await request.get('/api/doctor/list')
    const rows = extractDoctorListFromResponse(res)
    doctorList.value = rows.map(mapDoctorItem).filter(Boolean)
  } catch {
    doctorList.value = []
  } finally {
    doctorListLoading.value = false
  }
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
  if (reconnectAttempts.value >= 5) {
    wsStatus.value = 'disconnected'
    ElMessage.error('连接失败已达上限，请检查后端服务或联系管理员')
    console.error('WebSocket 重连达到最大次数，停止重连')
    shouldReconnect.value = false  // 阻止继续重连
    return
  }

  wsStatus.value = 'reconnecting'
  const attempt = reconnectAttempts.value
  reconnectAttempts.value += 1

  // 指数退避：第1次500ms，第2次2000ms，第3次4500ms...
  const delay = Math.min(8000, 500 * (attempt + 1) + Math.floor(Math.random() * 300))
  ElMessage.info(`${delay / 1000}秒后进行第 ${attempt + 1} 次重连...`)
  console.warn(`计划第 ${attempt + 1} 次 WebSocket 重连，延迟 ${delay}ms`)

  reconnectTimer.value = setTimeout(() => {
    connectWs()
  }, delay)
}

function connectWs() {
  if (!consultationId.value) return
  if (wsRef.value && (wsRef.value.readyState === WebSocket.OPEN || wsRef.value.readyState === WebSocket.CONNECTING)) return

  manualClose.value = false
  wsStatus.value = 'connecting'

  // 获取 token，并移除 'Bearer ' 前缀（如果存在）
  let token = localStorage.getItem('token') || ''
  if (token.startsWith('Bearer ')) {
    token = token.replace('Bearer ', '')
  }

  const wsUrl = `ws://localhost:8080/api/ws/chat/${consultationId.value}/${token}`

  let ws = null
  try {
    ws = new WebSocket(wsUrl)
  } catch (e) {
    wsStatus.value = 'disconnected'
    ElMessage.error('WebSocket 创建失败，请检查网络和服务器状态')
    scheduleReconnect()
    return
  }

  wsRef.value = ws

  ws.onopen = () => {
    wsStatus.value = 'connected'
    reconnectAttempts.value = 0
    ElMessage.success(`已连接到 ${selectedDoctor.value?.name || '医生'}，可以开始问诊了`)
    // 刷新队列消息（重连后自动发送之前未发出的消息）
    const q = sendQueue.value.splice(0)
    for (const item of q) {
      try {
        wsRef.value?.send(item)
      } catch (e) {
        console.error('队列消息发送失败:', e)
      }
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
    } catch (parseError) {
      // 后端可能返回纯文本（非 JSON），兜底显示
      console.warn('消息解析失败，尝试作为纯文本处理:', parseError)
      pushMessage({
        content: String(event.data),
        isMe: false,
        time: formatTime()
      })
      scrollToBottom()
    }
  }

  ws.onerror = (error) => {
    // onerror 通常后面会触发 onclose，这里做日志记录
    console.error('WebSocket 错误:', error)
    if (wsStatus.value === 'connected') {
      ElMessage.warning('连接发生错误，正在尝试重新连接...')
    }
    if (wsStatus.value !== 'connected') wsStatus.value = 'reconnecting'
  }

  ws.onclose = () => {
    if (wsRef.value) {
      wsRef.value = null
    }
    if (manualClose.value) {
      wsStatus.value = 'disconnected'
      return
    }
    // 自动重连逻辑
    scheduleReconnect()
  }
}

async function onSelectDoctor(doc) {
  if (!doc) return
  if (consultationLoading.value) return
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

  consultationLoading.value = true
  try {
    // 调用接口创建或获取问诊房间，成功获取 roomId
    const res = await request.post(`/api/consultation/start?doctorId=${encodeURIComponent(doc.id)}`)
    const cid =
      res?.consultationId ??
      res?.roomId ??
      res?.id ??
      (typeof res === 'string' || typeof res === 'number' ? res : null)

    if (!cid) {
      throw new Error('后端未返回有效的 roomId 或 consultationId')
    }

    consultationId.value = cid

    // 显示系统提示，告知用户已进入房间
    pushMessage({
      content: `已为你创建/获取问诊房间，正在建立 WebSocket 连接...`,
      isMe: false,
      time: formatTime()
    })

    // 立刻初始化 WebSocket 连接
    connectWs()
  } catch (err) {
    wsStatus.value = 'disconnected'
    shouldReconnect.value = false
    ElMessage.error(`无法连接医生（${err.message}），请检查网络和后端服务`)

    // 演示模式降级：允许页面继续可用，但提示用户异常
    consultationId.value = `demo_${Date.now()}`
    wsStatus.value = 'disconnected'
    pushMessage({
      content: '系统提示：连接异常。请确保后端服务已启动，WebSocket 端口已开放。',
      isMe: false,
      time: formatTime()
    })
    console.error('问诊房间创建失败:', err)
  } finally {
    consultationLoading.value = false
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

  // 检查 WebSocket 连接状态
  if (!wsRef.value || wsRef.value.readyState !== WebSocket.OPEN) {
    ElMessage.warning('连接未就绪，消息已保存到队列，连接恢复后自动发送')
    // 仍允许把消息先显示为”我发的”，提升用户体验
    pushMessage({ content: text, isMe: true, time: formatTime() })
    draft.value = ''
    // 将消息加入队列，等待重连后发送
    try {
      const msg = JSON.stringify({ msgType: 'text', content: text })
      // 队列最多保持 20 条消息，防止内存溢出
      if (sendQueue.value.length > 20) sendQueue.value.shift()
      sendQueue.value.push(msg)
    } catch (err) {
      console.error('消息序列化失败:', err)
    }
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
  } catch (sendErr) {
    ElMessage.error('发送失败，已加入重发队列')
    // 消息仍显示，但加入队列待重连
    pushMessage({ content: text, isMe: true, time: formatTime() })
    try {
      const msg = JSON.stringify({ msgType: 'text', content: text })
      if (sendQueue.value.length > 20) sendQueue.value.shift()
      sendQueue.value.push(msg)
    } catch (err) {
      console.error('消息加入队列失败:', err)
    }
    scheduleReconnect()
    draft.value = ''
  } finally {
    sending.value = false
  }
}

onMounted(() => {
  fetchDoctorList()
})

onBeforeUnmount(() => {
  // 清理所有资源：关闭 WebSocket 连接、清除定时器、清空消息队列
  clearWsAndTimer()
  // 如果离开页面时消息队列还有内容，可选地上报到日志系统
  if (sendQueue.value.length > 0) {
    console.warn('页面卸载时，仍有未发送的消息在队列中:', sendQueue.value.length)
  }
  sendQueue.value = []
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

.panel-title-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.doctor-subtitle {
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
}

.doctor-subtitle strong {
  color: #409eff;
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

.left-empty {
  padding: 24px 8px;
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

