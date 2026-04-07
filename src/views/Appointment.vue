<template>
  <div class="appt-page">
    <div class="page-head">
      <div class="head-left">
        <div class="icon-badge">
          <el-icon><Calendar /></el-icon>
        </div>
        <div class="head-text">
          <div class="head-title">预约挂号</div>
          <div class="head-sub">选择排班，确认预约后将按 scheduleId 挂号并刷新列表</div>
        </div>
      </div>
      <div class="head-right">
        <el-button :loading="loading" type="primary" plain @click="loadSchedules">
          <el-icon class="mr6"><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <el-skeleton :loading="loading" animated>
      <template #template>
        <el-row :gutter="16">
          <el-col v-for="n in 4" :key="n" :xs="24" :sm="12" :md="8" :lg="6" class="col">
            <el-skeleton-item variant="rect" style="height: 220px; border-radius: 14px" />
          </el-col>
        </el-row>
      </template>
      <el-row :gutter="16">
        <el-col
          v-for="item in scheduleList"
          :key="item.scheduleId"
          :xs="24"
          :sm="12"
          :md="8"
          :lg="6"
          class="col"
        >
          <el-card class="schedule-card card-hover" shadow="hover">
            <div class="card-top">
              <div class="doctor">
                <div class="doctor-name">{{ item.doctorName || '医生' }}</div>
                <div class="doctor-sub">排班编号：{{ item.scheduleId }}</div>
              </div>
              <el-tag :type="shiftTagType(item.shiftType)" effect="light">
                {{ shiftText(item.shiftType) }}
              </el-tag>
            </div>

            <div class="card-mid">
              <div class="info-row">
                <span class="k">日期</span>
                <span class="v">{{ item.scheduleDate || '—' }}</span>
              </div>
              <div class="info-row">
                <span class="k">剩余号源</span>
                <span class="v">
                  <el-tag :type="capacityTagType(item.availableCapacity)" effect="light" class="cap-tag">
                    {{ item.availableCapacity }}
                  </el-tag>
                </span>
              </div>
            </div>

            <div class="card-bottom">
              <div class="cap-tip" :class="{ full: item.availableCapacity <= 0 }">
                {{ item.availableCapacity <= 0 ? '当前班次已满诊' : '可预约' }}
              </div>
              <el-button
                type="primary"
                :disabled="item.availableCapacity <= 0 || bookingScheduleId === item.scheduleId"
                :loading="bookingScheduleId === item.scheduleId"
                @click="onBook(item)"
              >
                立即预约
              </el-button>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </el-skeleton>

    <el-empty v-if="!loading && scheduleList.length === 0" description="暂无可预约排班" />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import request from '@/utils/request'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Calendar, Refresh } from '@element-plus/icons-vue'

const loading = ref(false)
const bookingScheduleId = ref(null)
const scheduleList = ref([])

/**
 * 兼容：axios 已返回 response.data；后端也可能再包一层 data / list
 */
function extractAppointmentListPayload(res) {
  if (res == null) return []
  if (Array.isArray(res)) return res
  const inner = res.data !== undefined ? res.data : res
  if (Array.isArray(inner)) return inner
  if (Array.isArray(inner?.list)) return inner.list
  if (Array.isArray(inner?.records)) return inner.records
  if (Array.isArray(inner?.rows)) return inner.rows
  return []
}

function normalizeSchedules(res) {
  const list = extractAppointmentListPayload(res)
  return list
    .map((d, idx) => {
      const rawScheduleId = d.scheduleId ?? d.id ?? d.sid ?? d.schedule_id
      const scheduleId =
        rawScheduleId === undefined || rawScheduleId === null || rawScheduleId === ''
          ? ''
          : String(rawScheduleId)
      const shiftType = Number(d.shiftType ?? d.shift ?? 1)
      const availableCapacity = Number(d.availableCapacity ?? d.available ?? d.left ?? d.remain ?? 0)
      return {
        ...d,
        scheduleId,
        doctorName: d.doctorName ?? d.name ?? d.username ?? '医生',
        scheduleDate: d.scheduleDate ?? d.date ?? '',
        shiftType: Number.isFinite(shiftType) ? shiftType : 1,
        availableCapacity: Number.isFinite(availableCapacity)
          ? Math.max(0, Math.floor(availableCapacity))
          : 0
      }
    })
    .filter((x) => x.scheduleId !== '')
}

async function loadSchedules() {
  loading.value = true
  try {
    const res = await request.get('/api/appointment/list')
    scheduleList.value = normalizeSchedules(res)
  } catch {
    scheduleList.value = []
  } finally {
    loading.value = false
  }
}

function shiftText(v) {
  const n = Number(v)
  if (n === 1) return '上午'
  if (n === 2) return '下午'
  if (n === 3) return '全天'
  return '—'
}

function shiftTagType(v) {
  const n = Number(v)
  if (n === 1) return 'primary'
  if (n === 2) return 'warning'
  if (n === 3) return 'success'
  return 'info'
}

function capacityTagType(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return 'danger'
  if (v <= 3) return 'warning'
  return 'success'
}

async function onBook(item) {
  const scheduleId = item?.scheduleId
  if (scheduleId === undefined || scheduleId === null || scheduleId === '') {
    ElMessage.error('缺少 scheduleId，无法预约')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确认预约「${item.doctorName || '医生'} · ${item.scheduleDate || '—'} · ${shiftText(
        item.shiftType
      )}」吗？\n系统将按 scheduleId 提交挂号并刷新号源。`,
      '二次确认',
      {
        confirmButtonText: '确认预约',
        cancelButtonText: '再想想',
        type: 'warning',
        draggable: true
      }
    )
  } catch {
    return
  }

  let symptomDesc = ''
  try {
    const res = await ElMessageBox.prompt('请简要描述本次就诊症状（用于生成问诊记录）', '补充信息', {
      confirmButtonText: '继续预约',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '例如：咳嗽 3 天、低烧、咽痛等',
      inputAutosize: { minRows: 3, maxRows: 6 },
      draggable: true,
      closeOnClickModal: false
    })
    symptomDesc = (res?.value ?? '').trim()
  } catch {
    return
  }

  bookingScheduleId.value = scheduleId
  try {
    // 兼容两种后端绑定方式：
    // - @RequestParam Long scheduleId（从 query 取）
    // - @RequestBody { scheduleId }（从 JSON body 取）
    // 兼容后端写入问诊记录时的必填字段：symptomDesc / symptom_desc（避免 NOT NULL 无默认值导致 400）
    await request.post(
      '/api/appointment/book',
      { scheduleId, symptomDesc, symptom_desc: symptomDesc },
      { params: { scheduleId, symptomDesc, symptom_desc: symptomDesc } }
    )
    ElMessage.success('预约成功')
    await loadSchedules()
  } catch {
    // request.js 已经提示过错误，这里不重复报错
  } finally {
    bookingScheduleId.value = null
  }
}

onMounted(() => {
  loadSchedules()
})
</script>

<style scoped>
.appt-page {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding: 14px 14px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(255, 255, 255, 0.78));
  border: 1px solid rgba(15, 23, 42, 0.06);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.icon-badge {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 30% 30%, rgba(64, 158, 255, 0.45), rgba(64, 158, 255, 0.10));
  border: 1px solid rgba(64, 158, 255, 0.20);
  color: #1d4ed8;
}

.head-text {
  min-width: 0;
}
.head-title {
  font-weight: 900;
  color: #0f172a;
  font-size: 18px;
  letter-spacing: 0.2px;
}
.head-sub {
  margin-top: 2px;
  color: #64748b;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mr6 {
  margin-right: 6px;
}

.col {
  margin-bottom: 16px;
}

.schedule-card {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
}

.card-hover {
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.card-hover:hover {
  transform: translateY(-1px);
  box-shadow: 0 12px 34px rgba(15, 23, 42, 0.10);
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.doctor {
  min-width: 0;
}
.doctor-name {
  font-weight: 950;
  color: #0f172a;
  font-size: 16px;
  letter-spacing: 0.2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.doctor-sub {
  margin-top: 6px;
  color: #64748b;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.card-mid {
  margin-top: 12px;
  padding: 10px 10px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid rgba(15, 23, 42, 0.06);
  display: grid;
  gap: 8px;
}
.info-row {
  display: grid;
  grid-template-columns: 52px 1fr;
  gap: 10px;
  align-items: start;
}
.k {
  color: #64748b;
  font-size: 12px;
  font-weight: 800;
}
.v {
  color: #0f172a;
  font-size: 12px;
  font-weight: 650;
  line-height: 1.55;
}
.cap-tag {
  font-weight: 850;
}

.card-bottom {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cap-tip {
  font-size: 12px;
  font-weight: 850;
  color: #16a34a;
}
.cap-tip.full {
  color: #ef4444;
}
</style>
