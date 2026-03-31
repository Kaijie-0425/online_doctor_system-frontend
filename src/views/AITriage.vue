<template>
  <div class="ai-triage">
    <div class="panel chat-panel">
      <div class="panel-head">
        <div class="head-left">
          <div class="head-badge">
            <span class="badge-dot" />
            大模型问诊对话舱
          </div>
          <div class="head-sub">仿微信气泡 · 患者右侧绿色 · AI 左侧白色</div>
        </div>
        <div class="head-right">
          <el-button size="small" @click="resetChat">清空对话</el-button>
        </div>
      </div>

      <el-scrollbar ref="scrollRef" class="chat-scroll">
        <div class="chat-list">
          <div v-for="m in messages" :key="m.id" class="msg-row" :class="m.role">
            <div v-if="m.role === 'ai'" class="avatar ai-avatar">AI</div>
            <div class="bubble">
              <div class="content">{{ m.content }}</div>
              <div class="meta">{{ m.time }}</div>
            </div>
            <div v-if="m.role === 'user'" class="avatar user-avatar">我</div>
          </div>
        </div>
      </el-scrollbar>

      <div class="composer">
        <el-input
          v-model="symptoms"
          class="composer-input"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 5 }"
          placeholder="请输入症状描述（回车发送，Shift+Enter 换行）"
          @keydown="onKeydown"
        />
        <el-button type="primary" class="send-btn" :loading="sending" @click="send">
          发送
        </el-button>
      </div>
    </div>

    <div class="panel vitals-panel">
      <div class="panel-head">
        <div class="head-left">
          <div class="head-badge">
            <span class="badge-radar" />
            体征录入与预警雷达
          </div>
          <div class="head-sub">输入关键体征数值，获取即时风险提示</div>
        </div>
      </div>

      <el-card class="vitals-card" shadow="never">
        <div class="radar">
          <div class="radar-sweep" />
          <div class="radar-ring r1" />
          <div class="radar-ring r2" />
          <div class="radar-ring r3" />
          <div class="radar-cross c1" />
          <div class="radar-cross c2" />
          <div class="radar-text">RISK</div>
        </div>

        <el-form label-position="top" :model="vitals" class="vitals-form">
          <el-form-item label="收缩压 (systolicBp)">
            <el-input-number v-model="vitals.systolicBp" :min="0" :max="300" :step="1" controls-position="right" />
          </el-form-item>
          <el-form-item label="舒张压 (diastolicBp)">
            <el-input-number v-model="vitals.diastolicBp" :min="0" :max="200" :step="1" controls-position="right" />
          </el-form-item>
          <el-form-item label="空腹血糖 (bloodSugar)">
            <el-input-number
              v-model="vitals.bloodSugar"
              :min="0"
              :max="50"
              :step="0.1"
              :precision="1"
              controls-position="right"
            />
          </el-form-item>
          <el-form-item label="心率 (heartRate)">
            <el-input-number v-model="vitals.heartRate" :min="0" :max="250" :step="1" controls-position="right" />
          </el-form-item>

          <el-button type="success" class="eval-btn" :loading="evaluating" @click="evaluateVitals">
            立即评估
          </el-button>
        </el-form>

        <div v-if="vitalsResult" class="vitals-result">
          <el-alert :title="vitalsResult" :type="vitalsAlertType" show-icon :closable="false" />
        </div>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import request from '@/utils/request'

const nowText = () => {
  const d = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

const uid = () => `${Date.now()}_${Math.random().toString(16).slice(2)}`

const scrollRef = ref()

const symptoms = ref('')
const sending = ref(false)

const messages = ref([
  {
    id: uid(),
    role: 'ai',
    content:
      '你好，我是你的 AI 分诊助手。请描述你的主要不适（如：发热、咳嗽、胸闷、腹痛等），并补充持续时间与伴随症状。',
    time: nowText()
  }
])

const scrollToBottom = async () => {
  await nextTick()
  const wrap = scrollRef.value?.wrapRef
  if (wrap) wrap.scrollTop = wrap.scrollHeight
}

const pushMsg = async (role, content) => {
  messages.value.push({ id: uid(), role, content, time: nowText() })
  await scrollToBottom()
}

const onKeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    send()
  }
}

const send = async () => {
  const text = symptoms.value.trim()
  if (!text || sending.value) return

  symptoms.value = ''
  await pushMsg('user', text)

  sending.value = true
  try {
    // 关键契约：后端返回纯文本字符串回复
    const res = await request.post('/api/health/assess', { symptoms: text })
    await pushMsg('ai', res)
  } finally {
    sending.value = false
  }
}

const resetChat = async () => {
  messages.value = [
    {
      id: uid(),
      role: 'ai',
      content: '对话已清空。请重新描述你的症状，我会根据你提供的信息给出初步建议与就医指引。',
      time: nowText()
    }
  ]
  await scrollToBottom()
}

const vitals = reactive({
  systolicBp: 120,
  diastolicBp: 80,
  bloodSugar: 5.6,
  heartRate: 75
})

const evaluating = ref(false)
const vitalsResult = ref('')

const vitalsAlertType = computed(() => {
  const t = vitalsResult.value || ''
  if (t.includes('正常')) return 'success'
  if (t.includes('预警') || t.includes('异常')) return 'error'
  return 'info'
})

const evaluateVitals = async () => {
  if (evaluating.value) return
  evaluating.value = true
  vitalsResult.value = ''
  try {
    // 关键契约：后端返回纯文本字符串预警结果
    const res = await request.post('/api/health/vitals', {
      systolicBp: vitals.systolicBp,
      diastolicBp: vitals.diastolicBp,
      bloodSugar: vitals.bloodSugar,
      heartRate: vitals.heartRate
    })
    vitalsResult.value = res
  } finally {
    evaluating.value = false
  }
}
</script>

<style scoped>
.ai-triage {
  display: grid;
  grid-template-columns: 3fr 2fr; /* 60/40 */
  gap: 16px;
  min-height: calc(100vh - 96px);
}

.panel {
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.panel-head {
  padding: 14px 14px 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
  background: linear-gradient(180deg, rgba(245, 247, 250, 0.9), rgba(255, 255, 255, 0.9));
}

.head-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 900;
  color: #0f172a;
}

.badge-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 0 0 6px rgba(64, 158, 255, 0.12);
}

.badge-radar {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #67c23a 0%, #409eff 65%, #0b3a7d 100%);
  box-shadow: 0 0 0 6px rgba(103, 194, 58, 0.12);
}

.head-sub {
  margin-top: 4px;
  font-size: 12px;
  color: #64748b;
}

.chat-scroll {
  flex: 1;
  padding: 14px;
  background: radial-gradient(900px 420px at 40% 15%, rgba(64, 158, 255, 0.08), transparent 55%),
    radial-gradient(900px 520px at 90% 80%, rgba(103, 194, 58, 0.06), transparent 55%),
    #f5f7fa;
}

.chat-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.msg-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.msg-row.ai {
  justify-content: flex-start;
}

.msg-row.user {
  justify-content: flex-end;
}

.avatar {
  width: 34px;
  height: 34px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-weight: 900;
  font-size: 12px;
  user-select: none;
}

.ai-avatar {
  background: rgba(255, 255, 255, 0.95);
  border: 1px solid rgba(15, 23, 42, 0.08);
  color: #0f172a;
  box-shadow: 0 10px 22px rgba(15, 23, 42, 0.06);
}

.user-avatar {
  background: rgba(103, 194, 58, 0.2);
  border: 1px solid rgba(103, 194, 58, 0.28);
  color: #14532d;
}

.bubble {
  max-width: min(520px, 70%);
  border-radius: 14px;
  padding: 10px 12px;
  position: relative;
  box-shadow: 0 12px 26px rgba(15, 23, 42, 0.06);
  border: 1px solid rgba(15, 23, 42, 0.06);
}

.msg-row.ai .bubble {
  background: rgba(255, 255, 255, 0.98);
  color: #0f172a;
}

.msg-row.user .bubble {
  background: linear-gradient(135deg, #67c23a, #34d399);
  color: #ffffff;
  border: 1px solid rgba(103, 194, 58, 0.28);
}

.content {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.55;
  font-size: 14px;
}

.meta {
  margin-top: 6px;
  font-size: 11px;
  opacity: 0.7;
}

.composer {
  padding: 12px;
  border-top: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.92);
  display: grid;
  grid-template-columns: 1fr 110px;
  gap: 10px;
  align-items: end;
}

.send-btn {
  height: 44px;
  border-radius: 12px;
  font-weight: 800;
}

.vitals-panel {
  background: radial-gradient(900px 520px at 20% 20%, rgba(64, 158, 255, 0.08), transparent 60%),
    radial-gradient(900px 520px at 80% 80%, rgba(103, 194, 58, 0.08), transparent 60%),
    rgba(255, 255, 255, 0.88);
}

.vitals-card {
  margin: 14px;
  border-radius: 16px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.92);
  overflow: hidden;
}

.radar {
  height: 168px;
  border-radius: 16px;
  margin: 12px;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at 50% 50%, rgba(103, 194, 58, 0.12), rgba(64, 158, 255, 0.08), transparent 70%),
    linear-gradient(135deg, rgba(7, 26, 58, 0.08), rgba(7, 26, 58, 0));
  border: 1px solid rgba(64, 158, 255, 0.14);
}

.radar-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 1px dashed rgba(64, 158, 255, 0.22);
}
.r1 {
  width: 48px;
  height: 48px;
}
.r2 {
  width: 98px;
  height: 98px;
}
.r3 {
  width: 150px;
  height: 150px;
}

.radar-cross {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 160px;
  height: 1px;
  background: rgba(103, 194, 58, 0.16);
  transform: translate(-50%, -50%);
}
.c2 {
  transform: translate(-50%, -50%) rotate(90deg);
}

.radar-sweep {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 220px;
  height: 220px;
  transform: translate(-50%, -50%);
  background: conic-gradient(from 90deg, rgba(103, 194, 58, 0.0), rgba(103, 194, 58, 0.24), rgba(103, 194, 58, 0.0));
  animation: sweep 2.2s linear infinite;
  filter: blur(0.2px);
  opacity: 0.85;
}

@keyframes sweep {
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}

.radar-text {
  position: absolute;
  right: 10px;
  bottom: 8px;
  font-size: 12px;
  letter-spacing: 2px;
  font-weight: 900;
  color: rgba(15, 23, 42, 0.55);
}

.vitals-form {
  padding: 0 12px 12px;
}

.eval-btn {
  width: 100%;
  height: 42px;
  border-radius: 12px;
  font-weight: 900;
}

.vitals-result {
  padding: 0 12px 14px;
}

@media (max-width: 1100px) {
  .ai-triage {
    grid-template-columns: 1fr;
  }
}
</style>
