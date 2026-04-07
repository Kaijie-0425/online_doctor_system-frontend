<template>
  <div class="ai-triage">
    <!-- 左侧：对话舱 -->
    <div class="panel chat-panel">
      <div class="panel-head">
        <div class="head-left">
          <div class="head-badge">
            <span class="badge-dot" />
            AI 智能问诊
          </div>
          <div class="head-sub">患者消息靠右 · AI 回复靠左 · 实时互动</div>
        </div>
        <div class="head-right">
          <el-button size="small" text @click="resetChat">清空对话</el-button>
        </div>
      </div>

      <el-scrollbar ref="scrollRef" class="chat-scroll">
        <div class="chat-list">
          <!-- 欢迎消息 -->
          <div v-if="messages.length === 1" class="welcome-banner">
            <div class="welcome-icon">💬</div>
            <div class="welcome-text">
              <div class="welcome-title">开始智能分诊</div>
              <div class="welcome-desc">请描述您的症状，我将为您进行初步评估</div>
            </div>
          </div>

          <!-- 消息列表 -->
          <div v-for="m in messages" :key="m.id" class="msg-row" :class="m.role">
            <!-- AI 消息 -->
            <template v-if="m.role === 'ai'">
              <div class="avatar ai-avatar">
                <el-icon><ChatDotRound /></el-icon>
              </div>
              <div class="bubble-wrapper">
                <div class="bubble ai">
                  <div class="content">{{ m.content }}</div>
                  <div class="meta">{{ m.time }}</div>
                </div>
              </div>
            </template>

            <!-- 用户消息 -->
            <template v-else>
              <div class="bubble-wrapper">
                <div class="bubble user">
                  <div class="content">{{ m.content }}</div>
                  <div class="meta">{{ m.time }}</div>
                </div>
              </div>
              <div class="avatar user-avatar">
                <el-icon><User /></el-icon>
              </div>
            </template>
          </div>

          <!-- 加载动画 -->
          <div v-if="sending" class="msg-row ai">
            <div class="avatar ai-avatar">
              <el-icon><ChatDotRound /></el-icon>
            </div>
            <div class="bubble-wrapper">
              <div class="bubble ai typing-indicator">
                <span class="dot" />
                <span class="dot" />
                <span class="dot" />
              </div>
            </div>
          </div>
        </div>
      </el-scrollbar>

      <!-- 输入框 -->
      <div class="composer">
        <el-input
          v-model="symptoms"
          class="composer-input"
          type="textarea"
          :autosize="{ minRows: 2, maxRows: 4 }"
          placeholder="请输入症状描述（Ctrl+Enter 发送）"
          @keydown.ctrl.enter="send"
        />
        <el-button type="primary" class="send-btn" :loading="sending" @click="send">
          {{ sending ? '发送中...' : '发送' }}
        </el-button>
      </div>
    </div>

    <!-- 右侧：体征评估 -->
    <div class="panel vitals-panel">
      <div class="panel-head">
        <div class="head-left">
          <div class="head-badge">
            <span class="badge-radar" />
            体征评估
          </div>
          <div class="head-sub">输入关键体征，获取健康评估</div>
        </div>
      </div>

      <el-card class="vitals-card" shadow="never">
        <!-- 雷达背景 -->
        <div class="radar">
          <div class="radar-sweep" />
          <div class="radar-ring r1" />
          <div class="radar-ring r2" />
          <div class="radar-ring r3" />
          <div class="radar-cross c1" />
          <div class="radar-cross c2" />
          <div class="radar-dot" />
          <div class="radar-text">VITALS</div>
        </div>

        <!-- 表单 -->
        <el-form label-position="top" :model="vitals" class="vitals-form">
          <el-form-item label="收缩压 (mmHg)">
            <el-input-number
              v-model.number="vitals.systolicBp"
              :min="30"
              :max="250"
              :step="1"
              controls-position="right"
              placeholder="90-140"
            />
            <span class="form-hint">正常: 90-140</span>
          </el-form-item>
          <el-form-item label="舒张压 (mmHg)">
            <el-input-number
              v-model.number="vitals.diastolicBp"
              :min="20"
              :max="150"
              :step="1"
              controls-position="right"
              placeholder="60-90"
            />
            <span class="form-hint">正常: 60-90</span>
          </el-form-item>
          <el-form-item label="空腹血糖 (mg/dL)">
            <el-input-number
              v-model.number="vitals.bloodSugar"
              :min="20"
              :max="500"
              :step="0.1"
              :precision="1"
              controls-position="right"
              placeholder="70-100"
            />
            <span class="form-hint">正常: 70-100</span>
          </el-form-item>
          <el-form-item label="心率 (bpm)">
            <el-input-number
              v-model.number="vitals.heartRate"
              :min="20"
              :max="250"
              :step="1"
              controls-position="right"
              placeholder="60-100"
            />
            <span class="form-hint">正常: 60-100</span>
          </el-form-item>

          <el-button type="success" class="eval-btn" :loading="evaluating" @click="evaluateVitals">
            {{ evaluating ? '评估中...' : '立即评估' }}
          </el-button>
        </el-form>

        <!-- 评估结果 -->
        <transition name="slide-fade">
          <div v-if="vitalsResult" class="vitals-result">
            <el-alert
              :title="vitalsResultTitle"
              :description="vitalsResult"
              :type="vitalsAlertType"
              show-icon
              :closable="true"
              @close="vitalsResult = ''"
            />
          </div>
        </transition>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'
import { ChatDotRound, User } from '@element-plus/icons-vue'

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

// 初始欢迎消息
const messages = ref([
  {
    id: uid(),
    role: 'ai',
    content: '您好！我是家庭医生 AI 分诊助手。请描述您目前的症状，包括发病时间、症状表现和伴随不适，我将为您进行初步健康评估。',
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

const send = async () => {
  const text = symptoms.value.trim()
  if (!text) {
    ElMessage.warning('请输入症状描述')
    return
  }
  if (sending.value) return

  symptoms.value = ''
  await pushMsg('user', text)

  sending.value = true
  try {
    // AI 接口可能比较慢，设置 30 秒超时
    const res = await request.post('/api/health/assess', { symptoms: text }, { timeout: 30000 })
    const aiReply = res.data || res.message || res
    await pushMsg('ai', typeof aiReply === 'string' ? aiReply : JSON.stringify(aiReply))
    ElMessage.success('分诊完成')
  } catch (err) {
    const errMsg = err?.message || '处理请求时出错'
    if (errMsg.includes('timeout')) {
      await pushMsg('ai', '抱歉，AI 分诊耗时较长，请稍后重试或联系医生获得帮助。')
    } else {
      await pushMsg('ai', '抱歉，我在处理您的问题时遇到了困难。请稍后重试。')
    }
    console.error('AI 问诊失败:', err)
  } finally {
    sending.value = false
  }
}

const resetChat = async () => {
  messages.value = [
    {
      id: uid(),
      role: 'ai',
      content: '对话已清空。请重新描述您的症状，我会根据您提供的信息给出初步建议与就医指引。',
      time: nowText()
    }
  ]
  symptoms.value = ''
  await scrollToBottom()
}

// 体征表单
const vitals = reactive({
  systolicBp: null,
  diastolicBp: null,
  bloodSugar: null,
  heartRate: null
})

const evaluating = ref(false)
const vitalsResult = ref('')

const vitalsResultTitle = computed(() => {
  if (!vitalsResult.value) return '评估结果'
  if (vitalsResult.value.includes('正常')) return '✓ 体征正常'
  if (vitalsResult.value.includes('预警') || vitalsResult.value.includes('异常')) return '⚠ 需要关注'
  if (vitalsResult.value.includes('危险') || vitalsResult.value.includes('紧急')) return '❌ 异常预警'
  return '📊 评估结果'
})

const vitalsAlertType = computed(() => {
  const t = vitalsResult.value || ''
  if (t.includes('正常')) return 'success'
  if (t.includes('预警') || t.includes('异常')) return 'warning'
  if (t.includes('危险') || t.includes('紧急')) return 'error'
  return 'info'
})

const evaluateVitals = async () => {
  // 校验必填
  if (
    vitals.systolicBp === null ||
    vitals.systolicBp === '' ||
    vitals.diastolicBp === null ||
    vitals.diastolicBp === '' ||
    vitals.bloodSugar === null ||
    vitals.bloodSugar === '' ||
    vitals.heartRate === null ||
    vitals.heartRate === ''
  ) {
    ElMessage.warning('请填写所有体征数据')
    return
  }

  if (evaluating.value) return
  evaluating.value = true
  vitalsResult.value = ''

  try {
    const payload = {
      systolicBp: vitals.systolicBp,
      diastolicBp: vitals.diastolicBp,
      bloodSugar: vitals.bloodSugar,
      heartRate: vitals.heartRate
    }
    console.log('体征数据:', payload)
    // AI 接口超时时间设置为 30 秒
    const res = await request.post('/api/health/vitals', payload, { timeout: 30000 })
    console.log('评估结果:', res)
    const result = res?.data || res?.message || res
    vitalsResult.value = typeof result === 'string' ? result : JSON.stringify(result)
    ElMessage.success('评估完成')
  } catch (err) {
    console.error('体征评估失败:', err)
    const errMsg = err?.message || err?.response?.data?.message || '网络连接出错'

    // 判断错误类型
    if (errMsg.includes('timeout')) {
      vitalsResult.value = '评估耗时较长，请稍后重试或咨询医生。'
    } else if (errMsg.includes('Duplicate') || errMsg.includes('uk_patient_date')) {
      vitalsResult.value = '您今天已经评估过体征了。如需更新数据，请明天再来。'
      ElMessage.warning('您今天已经评估过体征了，明天可以重新评估')
    } else if (err?.response?.status === 500) {
      vitalsResult.value = '服务器暂时出错，请稍后重试。'
      ElMessage.error('服务器错误，请稍后重试')
    } else {
      vitalsResult.value = '体征评估失败，请检查网络连接后重试。'
      ElMessage.error('评估失败，请重试')
    }
  } finally {
    evaluating.value = false
  }
}
</script>

<style scoped>
.ai-triage {
  display: grid;
  grid-template-columns: 60% 40%;
  gap: 16px;
  padding: 16px;
  background: linear-gradient(135deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.panel {
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.06);
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.06);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: transform 160ms ease, box-shadow 160ms ease;
}

.panel:hover {
  transform: translateY(-2px);
  box-shadow: 0 24px 48px rgba(15, 23, 42, 0.12);
}

.panel-head {
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, rgba(245, 247, 250, 0.95), rgba(255, 255, 255, 0.95));
}

.head-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 900;
  color: #0f172a;
  font-size: 15px;
}

.badge-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 0 0 6px rgba(64, 158, 255, 0.12);
  animation: badgePulse 2s infinite;
}

@keyframes badgePulse {
  0%, 100% {
    box-shadow: 0 0 0 6px rgba(64, 158, 255, 0.12);
  }
  50% {
    box-shadow: 0 0 0 10px rgba(64, 158, 255, 0.06);
  }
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

.head-right {
  display: flex;
  gap: 8px;
}

/* ====== 左侧对话舱 ====== */
.chat-panel {
  min-height: calc(100vh - 140px);
}

.chat-scroll {
  flex: 1;
  padding: 16px;
  background: radial-gradient(900px 420px at 40% 15%, rgba(64, 158, 255, 0.04), transparent 55%),
    radial-gradient(900px 520px at 90% 80%, rgba(103, 194, 58, 0.03), transparent 55%),
    #f5f7fa;
}

.chat-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.welcome-banner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
  gap: 12px;
}

.welcome-icon {
  font-size: 48px;
  animation: welcomeBounce 2s ease-in-out infinite;
}

@keyframes welcomeBounce {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-8px);
  }
}

.welcome-title {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
}

.welcome-desc {
  font-size: 13px;
  color: #64748b;
}

.msg-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  animation: msgSlideIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  max-width: 100%;
}

@keyframes msgSlideIn {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.msg-row.ai {
  justify-content: flex-start;
}

.msg-row.user {
  justify-content: flex-end;
}

.avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  font-size: 18px;
  flex-shrink: 0;
  color: #fff;
}

.ai-avatar {
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 4px 12px rgba(64, 158, 255, 0.2);
}

.user-avatar {
  background: linear-gradient(135deg, #67c23a, #85ce61);
  box-shadow: 0 4px 12px rgba(103, 194, 58, 0.2);
}

.bubble-wrapper {
  display: flex;
  min-width: 0;
  max-width: 100%;
}

.msg-row.ai .bubble-wrapper {
  justify-content: flex-start;
  flex: 0 1 auto;
  max-width: 80%;
}

.msg-row.user .bubble-wrapper {
  justify-content: flex-end;
  flex: 0 1 auto;
  max-width: 80%;
}

.bubble {
  max-width: 100%;
  min-width: 60px;
  border-radius: 18px;
  padding: 12px 16px;
  position: relative;
  line-height: 1.6;
  word-break: break-word;
  overflow-wrap: break-word;
}

.bubble.ai {
  background: linear-gradient(135deg, #ffffff 0%, #fbfdff 100%);
  color: #0f172a;
  border: 1.5px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border-bottom-left-radius: 4px;
}

.bubble.user {
  background: linear-gradient(135deg, #67c23a 0%, #85ce61 100%);
  color: #ffffff;
  border: 1.5px solid rgba(103, 194, 58, 0.3);
  box-shadow: 0 6px 20px rgba(103, 194, 58, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.2);
  border-bottom-right-radius: 4px;
  font-weight: 500;
}

.content {
  font-size: 14px;
  white-space: normal;
  word-wrap: break-word;
  word-break: break-word;
}

.meta {
  margin-top: 6px;
  font-size: 11px;
  opacity: 0.65;
}

.typing-indicator {
  padding: 14px 18px;
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
}

.typing-indicator .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.3);
  animation: dotTyping 1.4s infinite;
}

.typing-indicator .dot:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator .dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes dotTyping {
  0%, 60%, 100% {
    opacity: 0.3;
    transform: translateY(0);
  }
  30% {
    opacity: 1;
    transform: translateY(-8px);
  }
}

.composer {
  padding: 12px;
  border-top: 1px solid rgba(15, 23, 42, 0.06);
  background: rgba(255, 255, 255, 0.95);
  display: grid;
  grid-template-columns: 1fr 90px;
  gap: 10px;
  align-items: end;
}

.composer-input :deep(.el-textarea__inner) {
  border: 1.5px solid rgba(15, 23, 42, 0.12);
  border-radius: 10px;
  font-size: 13px;
  resize: none;
  transition: border-color 200ms ease, box-shadow 200ms ease;
  background: rgba(255, 255, 255, 0.9);
}

.composer-input :deep(.el-textarea__inner:focus) {
  border-color: #409eff;
  box-shadow: 0 0 0 3px rgba(64, 158, 255, 0.1);
}

.send-btn {
  height: 42px;
  border-radius: 10px;
  font-weight: 800;
  transition: transform 120ms ease;
}

.send-btn:active {
  transform: scale(0.98);
}

/* ====== 右侧体征评估 ====== */
.vitals-panel {
  background: radial-gradient(900px 520px at 20% 20%, rgba(64, 158, 255, 0.04), transparent 60%),
    radial-gradient(900px 520px at 80% 80%, rgba(103, 194, 58, 0.03), transparent 60%),
    rgba(255, 255, 255, 0.92);
}

.vitals-card {
  margin: 16px;
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: rgba(255, 255, 255, 0.95);
  overflow: auto;
  max-height: calc(100vh - 200px);
}

.vitals-card :deep(.el-card__body) {
  padding: 0;
}

.radar {
  height: 180px;
  border-radius: 14px;
  margin: 16px;
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, rgba(64, 158, 255, 0.06), rgba(103, 194, 58, 0.04)),
    radial-gradient(circle at 50% 50%, rgba(103, 194, 58, 0.08), rgba(64, 158, 255, 0.06), transparent 70%);
  border: 1px solid rgba(64, 158, 255, 0.12);
}

.radar-sweep {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 240px;
  height: 240px;
  transform: translate(-50%, -50%);
  background: conic-gradient(from 90deg, rgba(103, 194, 58, 0), rgba(103, 194, 58, 0.2), rgba(103, 194, 58, 0));
  animation: radarSweep 2.4s linear infinite;
  filter: blur(1px);
  opacity: 0.8;
}

@keyframes radarSweep {
  to {
    transform: translate(-50%, -50%) rotate(360deg);
  }
}

.radar-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  border-radius: 999px;
  border: 1px dashed rgba(64, 158, 255, 0.18);
}

.r1 {
  width: 48px;
  height: 48px;
}

.r2 {
  width: 100px;
  height: 100px;
}

.r3 {
  width: 160px;
  height: 160px;
}

.radar-cross {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 180px;
  height: 1px;
  background: rgba(103, 194, 58, 0.12);
  transform: translate(-50%, -50%);
}

.radar-cross.c2 {
  transform: translate(-50%, -50%) rotate(90deg);
}

.radar-dot {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: radial-gradient(circle, #409eff, #0b3a7d);
  transform: translate(-50%, -50%);
  box-shadow: 0 0 8px rgba(64, 158, 255, 0.4);
}

.radar-text {
  position: absolute;
  right: 12px;
  bottom: 10px;
  font-size: 11px;
  letter-spacing: 2px;
  font-weight: 900;
  color: rgba(15, 23, 42, 0.4);
}

.vitals-form {
  padding: 16px 16px 0;
}

.vitals-form :deep(.el-form-item) {
  margin-bottom: 16px;
  position: relative;
}

.vitals-form :deep(.el-form-item__label) {
  color: #0f172a;
  font-weight: 700;
  font-size: 13px;
  margin-bottom: 6px;
}

.vitals-form :deep(.el-form-item__content) {
  position: relative;
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}

.vitals-form :deep(.el-input-number) {
  min-width: 140px;
  flex-shrink: 0;
}

.vitals-form :deep(.el-input-number .el-input__wrapper) {
  border: 1.5px solid rgba(15, 23, 42, 0.12);
  border-radius: 8px;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.vitals-form :deep(.el-input-number .el-input__wrapper:hover) {
  border-color: #409eff;
}

.vitals-form :deep(.el-input-number .el-input__wrapper:focus-within) {
  border-color: #409eff;
  box-shadow: 0 0 0 3px rgba(64, 158, 255, 0.1);
}

.form-hint {
  color: #67c23a;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.eval-btn {
  width: 100%;
  height: 42px;
  border-radius: 8px;
  font-weight: 800;
  margin: 20px 0 16px;
}

.vitals-result {
  padding: 0 16px 16px;
}

.vitals-result .el-alert {
  border-radius: 10px;
}

.vitals-result .el-alert :deep(.el-alert__title) {
  font-weight: 700;
}

.vitals-result .el-alert :deep(.el-alert__description) {
  margin-top: 6px;
  line-height: 1.6;
}

.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
}

.slide-fade-enter-from {
  transform: translateY(-12px);
  opacity: 0;
}

.slide-fade-leave-to {
  transform: translateY(-12px);
  opacity: 0;
}

/* 响应式 */
@media (max-width: 1200px) {
  .ai-triage {
    grid-template-columns: 1fr;
    gap: 16px;
  }

  .msg-row.ai .bubble-wrapper,
  .msg-row.user .bubble-wrapper {
    max-width: 85%;
  }
}

@media (max-width: 768px) {
  .ai-triage {
    padding: 8px;
    gap: 12px;
    min-height: auto;
  }

  .panel {
    border-radius: 12px;
    min-height: 400px;
  }

  .msg-row.ai .bubble-wrapper,
  .msg-row.user .bubble-wrapper {
    max-width: 90%;
  }

  .bubble {
    font-size: 13px;
  }

  .avatar {
    width: 32px;
    height: 32px;
    font-size: 14px;
  }

  .head-badge {
    font-size: 14px;
  }

  .composer {
    grid-template-columns: 1fr 70px;
    gap: 8px;
    padding: 10px;
  }

  .send-btn {
    height: 38px;
    font-size: 12px;
  }

  .vitals-card {
    margin: 12px;
    max-height: none;
  }

  .radar {
    height: 140px;
    margin: 12px;
  }

  .vitals-form {
    padding: 12px;
  }

  .eval-btn {
    margin: 16px 0 12px;
    height: 38px;
    font-size: 13px;
  }
}
</style>
