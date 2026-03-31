<template>
  <div class="ehr-page">
    <el-row :gutter="16">
      <el-col :xs="24" :sm="24" :md="8" :lg="7">
        <el-card class="panel card-hover" shadow="hover">
          <template #header>
            <div class="card-header">
              <div class="title">
                <el-icon><User /></el-icon>
                <span>患者档案</span>
              </div>
              <el-tag v-if="profile?.riskLevel" :type="riskTagType(profile.riskLevel)" effect="light">
                {{ profile.riskLevel }}
              </el-tag>
            </div>
          </template>

          <div class="profile">
            <el-avatar :size="64" :src="profile?.avatar" class="avatar">
              {{ profile?.name?.slice?.(0, 1) || '患' }}
            </el-avatar>
            <div class="meta">
              <div class="name-row">
                <div class="name">{{ profile?.name || '未命名' }}</div>
                <el-tag size="small" type="info" effect="plain">{{ profile?.gender || '未知' }}</el-tag>
              </div>
              <div class="sub">
                <span>{{ profile?.age ? `${profile.age} 岁` : '年龄未知' }}</span>
                <span class="dot">·</span>
                <span>{{ profile?.idNoMasked || '证件号未录入' }}</span>
              </div>
            </div>
          </div>

          <el-divider />

          <el-descriptions :column="1" size="small" class="desc" border>
            <el-descriptions-item label="血型">
              <span class="value">{{ profile?.bloodType || '未知' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="过敏史">
              <span class="value">{{ profile?.allergy || '无' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="慢病史">
              <span class="value">{{ profile?.chronic || '无' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="紧急联系人">
              <span class="value">{{ profile?.emergencyContact || '未设置' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="联系电话">
              <span class="value">{{ profile?.phoneMasked || '未录入' }}</span>
            </el-descriptions-item>
            <el-descriptions-item label="最近更新">
              <span class="value">{{ profile?.updatedAt || '—' }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>

      <el-col :xs="24" :sm="24" :md="16" :lg="17">
        <el-card class="panel card-hover" shadow="hover">
          <template #header>
            <div class="card-header">
              <div class="title">
                <el-icon><Document /></el-icon>
                <span>健康档案总览</span>
              </div>
              <div class="hint">接口异常时将自动使用 Mock 数据兜底展示</div>
            </div>
          </template>

          <el-tabs v-model="activeTab" class="tabs">
            <el-tab-pane label="就诊记录" name="visits">
              <div class="tab-body">
                <el-skeleton v-if="loading" :rows="6" animated />
                <el-empty v-else-if="visitList.length === 0" description="暂无就诊记录" />
                <el-timeline v-else class="timeline">
                  <el-timeline-item
                    v-for="item in visitList"
                    :key="item.id"
                    :timestamp="item.date"
                    :type="timelineType(item.level)"
                    :hollow="true"
                  >
                    <el-card class="visit-card" shadow="never">
                      <div class="visit-top">
                        <div class="visit-title">
                          <span class="dept">{{ item.department }}</span>
                          <el-tag size="small" effect="plain" :type="visitTagType(item.level)">
                            {{ item.level }}
                          </el-tag>
                        </div>
                        <div class="doctor">{{ item.doctor }} · {{ item.hospital }}</div>
                      </div>
                      <div class="visit-content">
                        <div class="line">
                          <span class="k">主诉</span>
                          <span class="v">{{ item.complaint }}</span>
                        </div>
                        <div class="line">
                          <span class="k">诊断</span>
                          <span class="v">{{ item.diagnosis }}</span>
                        </div>
                        <div class="line">
                          <span class="k">处置</span>
                          <span class="v">{{ item.plan }}</span>
                        </div>
                      </div>
                    </el-card>
                  </el-timeline-item>
                </el-timeline>
              </div>
            </el-tab-pane>

            <el-tab-pane label="体征趋势" name="vitals">
              <div class="tab-body">
                <el-skeleton v-if="loading" :rows="6" animated />
                <el-empty v-else-if="vitalList.length === 0" description="暂无体征数据" />
                <el-table v-else :data="vitalList" height="420" class="table" stripe>
                  <el-table-column prop="date" label="日期" width="130" />
                  <el-table-column label="血压(mmHg)" min-width="160">
                    <template #default="{ row }">
                      <span class="bp">
                        <span class="bp-s">{{ row.sbp }}</span>
                        <span class="sep">/</span>
                        <span class="bp-d">{{ row.dbp }}</span>
                      </span>
                      <el-tag v-if="row.bpLevel" size="small" class="ml8" :type="bpTagType(row.bpLevel)" effect="light">
                        {{ row.bpLevel }}
                      </el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="血糖(mmol/L)" min-width="150">
                    <template #default="{ row }">
                      <span :class="['glucose', glucoseClass(row.glucoseLevel)]">{{ row.glucose }}</span>
                      <el-tag
                        v-if="row.glucoseLevel"
                        size="small"
                        class="ml8"
                        :type="glucoseTagType(row.glucoseLevel)"
                        effect="light"
                      >
                        {{ row.glucoseLevel }}
                      </el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column prop="note" label="备注" min-width="220" show-overflow-tooltip />
                </el-table>
              </div>
            </el-tab-pane>
          </el-tabs>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import request from '@/utils/request'
import { Document, User } from '@element-plus/icons-vue'

const activeTab = ref('visits')
const loading = ref(false)

const profile = ref(null)
const visitList = ref([])
const vitalList = ref([])

const mockProfile = () => ({
  avatar: '',
  name: '李小雨',
  gender: '女',
  age: 28,
  idNoMasked: '1101********1234',
  bloodType: 'O',
  allergy: '青霉素（轻度皮疹）',
  chronic: '无',
  emergencyContact: '李先生（父亲）',
  phoneMasked: '138****8842',
  updatedAt: new Date().toLocaleString(),
  riskLevel: '低风险'
})

const mockVisits = () => [
  {
    id: 'v1',
    date: '2026-03-18 10:20',
    hospital: '社区卫生服务中心',
    department: '全科门诊',
    doctor: '王医生',
    complaint: '咳嗽 3 天，夜间加重',
    diagnosis: '上呼吸道感染',
    plan: '对症治疗 + 多饮水 + 复诊观察',
    level: '普通'
  },
  {
    id: 'v2',
    date: '2026-01-02 15:40',
    hospital: '市人民医院',
    department: '消化内科',
    doctor: '赵医生',
    complaint: '反酸、烧心',
    diagnosis: '胃食管反流病（疑）',
    plan: 'PPI 治疗 2 周，必要时胃镜检查',
    level: '重点'
  },
  {
    id: 'v3',
    date: '2025-11-08 09:05',
    hospital: '社区卫生服务中心',
    department: '健康管理',
    doctor: '张医生',
    complaint: '年度体检随访',
    diagnosis: '健康状态良好',
    plan: '建议规律运动 + 控糖控盐',
    level: '普通'
  }
]

const mockVitals = () => [
  { id: 't1', date: '2026-03-29', sbp: 118, dbp: 76, bpLevel: '正常', glucose: 5.2, glucoseLevel: '正常', note: '空腹' },
  { id: 't2', date: '2026-03-26', sbp: 126, dbp: 84, bpLevel: '偏高', glucose: 6.3, glucoseLevel: '偏高', note: '晚餐后 2h' },
  { id: 't3', date: '2026-03-22', sbp: 132, dbp: 88, bpLevel: '偏高', glucose: 5.6, glucoseLevel: '正常', note: '空腹' },
  { id: 't4', date: '2026-03-18', sbp: 116, dbp: 74, bpLevel: '正常', glucose: 5.1, glucoseLevel: '正常', note: '空腹' },
  { id: 't5', date: '2026-03-14', sbp: 124, dbp: 82, bpLevel: '偏高', glucose: 5.8, glucoseLevel: '正常', note: '空腹' }
]

function normalizeProfile(data) {
  if (!data || typeof data !== 'object') return mockProfile()
  return {
    ...mockProfile(),
    ...data
  }
}

function normalizeList(arr, fallbackFn) {
  return Array.isArray(arr) ? arr : fallbackFn()
}

async function loadEhr() {
  loading.value = true
  try {
    const res = await request.get('/api/ehr/profile')
    // 后端可能返回：{ profile, visits, vitals } 或者直接是一坨字段
    if (res && typeof res === 'object' && ('profile' in res || 'visits' in res || 'vitals' in res)) {
      profile.value = normalizeProfile(res.profile)
      visitList.value = normalizeList(res.visits, mockVisits)
      vitalList.value = normalizeList(res.vitals, mockVitals)
    } else {
      profile.value = normalizeProfile(res)
      visitList.value = mockVisits()
      vitalList.value = mockVitals()
    }
  } catch (e) {
    profile.value = mockProfile()
    visitList.value = mockVisits()
    vitalList.value = mockVitals()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  loadEhr()
})

const riskTagType = (level) => {
  if (level === '高风险') return 'danger'
  if (level === '中风险') return 'warning'
  return 'success'
}

const timelineType = (level) => {
  if (level === '重点') return 'warning'
  if (level === '急诊') return 'danger'
  return 'primary'
}

const visitTagType = (level) => {
  if (level === '急诊') return 'danger'
  if (level === '重点') return 'warning'
  return 'info'
}

const bpTagType = (level) => {
  if (level === '偏高') return 'warning'
  if (level === '偏低') return 'info'
  if (level === '异常') return 'danger'
  return 'success'
}

const glucoseTagType = (level) => {
  if (level === '偏高') return 'warning'
  if (level === '偏低') return 'info'
  if (level === '异常') return 'danger'
  return 'success'
}

const glucoseClass = (level) => {
  if (level === '偏高') return 'glucose-high'
  if (level === '偏低') return 'glucose-low'
  if (level === '异常') return 'glucose-abnormal'
  return 'glucose-ok'
}
</script>

<style scoped>
.ehr-page {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.panel {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  backdrop-filter: blur(6px);
}

.card-hover {
  transition: transform 160ms ease, box-shadow 160ms ease;
}
.card-hover:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 800;
  color: #0f172a;
}
.hint {
  color: #64748b;
  font-size: 12px;
}

.profile {
  display: flex;
  align-items: center;
  gap: 12px;
}
.avatar {
  background: radial-gradient(circle at 30% 30%, rgba(64, 158, 255, 0.45), rgba(64, 158, 255, 0.12));
}
.meta {
  flex: 1;
  min-width: 0;
}
.name-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.name {
  font-size: 18px;
  font-weight: 900;
  color: #0f172a;
}
.sub {
  margin-top: 4px;
  color: #64748b;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dot {
  margin: 0 6px;
}

.desc :deep(.el-descriptions__label) {
  width: 110px;
  color: #334155;
  font-weight: 700;
  background: #f8fafc;
}
.value {
  color: #0f172a;
  font-weight: 600;
}

.tabs :deep(.el-tabs__item) {
  font-weight: 700;
}
.tab-body {
  padding-top: 8px;
}

.timeline {
  padding: 2px 2px 2px 4px;
}
.visit-card {
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
}
.visit-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.visit-title {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 800;
  color: #0f172a;
}
.dept {
  letter-spacing: 0.2px;
}
.doctor {
  color: #64748b;
  font-size: 12px;
  margin-top: 2px;
}
.visit-content {
  margin-top: 10px;
  display: grid;
  gap: 8px;
}
.line {
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: 10px;
}
.k {
  color: #64748b;
  font-size: 12px;
  font-weight: 700;
}
.v {
  color: #0f172a;
  font-weight: 600;
  line-height: 1.55;
}

.table {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.06);
}
.bp {
  font-weight: 900;
  color: #0f172a;
}
.sep {
  margin: 0 3px;
  color: #94a3b8;
}
.ml8 {
  margin-left: 8px;
}
.glucose {
  font-weight: 900;
}
.glucose-ok {
  color: #16a34a;
}
.glucose-high {
  color: #d97706;
}
.glucose-low {
  color: #0ea5e9;
}
.glucose-abnormal {
  color: #dc2626;
}
</style>
