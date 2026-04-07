<template>
  <div class="patients-page">
    <el-card class="search-card" shadow="never">
      <div class="search-row">
        <div class="search-left">
          <div class="search-title">患者档案</div>
          <div class="search-sub">按姓名/手机号查询患者，并可调阅健康档案详情</div>
        </div>
      </div>

      <el-form :model="query" class="search-form" label-width="72px" @submit.prevent>
        <el-row :gutter="12">
          <el-col :xs="24" :sm="12" :md="8" :lg="7">
            <el-form-item label="姓名">
              <el-input
                v-model="query.realName"
                clearable
                placeholder="请输入患者姓名"
                @keyup.enter="onSearch"
              />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12" :md="8" :lg="7">
            <el-form-item label="手机号">
              <el-input
                v-model="query.phone"
                clearable
                placeholder="请输入手机号"
                @keyup.enter="onSearch"
              />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="24" :md="8" :lg="10">
            <div class="search-actions">
              <el-button type="primary" :loading="listLoading" @click="onSearch">查询</el-button>
              <el-button :disabled="listLoading" @click="onReset">重置</el-button>
            </div>
          </el-col>
        </el-row>
      </el-form>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table v-loading="listLoading" :data="patientList" stripe style="width: 100%">
        <el-table-column label="患者姓名" min-width="140">
          <template #default="{ row }">
            <div class="name-cell">
              <span class="name">{{ displayPatientName(row) }}</span>
              <el-tag v-if="row.realName && row.username && row.realName !== row.username" size="small" type="info" effect="plain">
                {{ row.username }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="phone" label="手机号" min-width="140">
          <template #default="{ row }">
            <span class="mono">{{ row.phone || '—' }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="createTime" label="注册时间" min-width="180">
          <template #default="{ row }">
            <span class="mono">{{ row.createTime || '—' }}</span>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link :icon="Document" @click="openDrawer(row)">
              调阅档案
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="!listLoading && patientList.length === 0" description="暂无患者数据" class="empty" />
    </el-card>

    <el-drawer
      v-model="drawerVisible"
      :title="drawerTitle"
      size="520px"
      direction="rtl"
      :with-header="true"
      :destroy-on-close="true"
    >
      <div v-loading="detailLoading" class="drawer-body">
        <el-empty v-if="!detailLoading && !hasDetail" description="暂无档案信息" />

        <el-descriptions
          v-else
          border
          :column="2"
          class="desc"
        >
          <el-descriptions-item label="身份证号">
            <span class="mono">{{ formatValue(detail.idCardNo ?? detail.idCard ?? detail.identityNo) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="出生日期">
            <span class="mono">{{ formatValue(detail.birthDate ?? detail.birthday) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="血型">
            <span>{{ formatValue(detail.bloodType) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="身高">
            <span class="mono">{{ formatValueNumberWithUnit(detail.height, 'cm') }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="体重">
            <span class="mono">{{ formatValueNumberWithUnit(detail.weight, 'kg') }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="过敏史">
            <template v-if="allergyList.length">
              <el-tag v-for="a in allergyList" :key="a" type="danger" effect="light" class="allergy-tag">
                {{ a }}
              </el-tag>
            </template>
            <span v-else>未录入</span>
          </el-descriptions-item>
          <el-descriptions-item label="紧急联系人">
            <span>{{ formatValue(detail.emergencyContact ?? detail.emergencyName) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="联系电话">
            <span class="mono">{{ formatValue(detail.emergencyPhone ?? detail.emergencyTel ?? detail.emergencyMobile) }}</span>
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import request from '@/utils/request'
import { Document } from '@element-plus/icons-vue'

const query = reactive({
  realName: '',
  phone: ''
})

const listLoading = ref(false)
const patientList = ref([])

function extractListPayload(res) {
  if (res == null) return []
  if (Array.isArray(res)) return res
  const inner = res.data !== undefined ? res.data : res
  if (Array.isArray(inner)) return inner
  if (Array.isArray(inner?.list)) return inner.list
  if (Array.isArray(inner?.records)) return inner.records
  if (Array.isArray(inner?.rows)) return inner.rows
  return []
}

function normalizePatients(res) {
  const list = extractListPayload(res)
  return list.map((d, idx) => ({
    ...d,
    userId: d.userId ?? d.id ?? d.uid ?? idx,
    realName: d.realName ?? d.real_name ?? '',
    username: d.username ?? d.userName ?? '',
    phone: d.phone ?? d.mobile ?? '',
    createTime: d.createTime ?? d.create_time ?? d.registerTime ?? ''
  }))
}

async function loadPatients() {
  listLoading.value = true
  try {
    const params = {}
    if (query.realName?.trim()) params.realName = query.realName.trim()
    if (query.phone?.trim()) params.phone = query.phone.trim()
    const res = await request.get('/patientProfile/list', { params })
    patientList.value = normalizePatients(res)
  } catch {
    patientList.value = []
  } finally {
    listLoading.value = false
  }
}

function onSearch() {
  loadPatients()
}

function onReset() {
  query.realName = ''
  query.phone = ''
  loadPatients()
}

function displayPatientName(row) {
  return row?.realName || row?.real_name || row?.username || row?.userName || '未命名患者'
}

// drawer
const drawerVisible = ref(false)
const detailLoading = ref(false)
const currentPatient = ref(null)
const detail = ref({})

const drawerTitle = computed(() => {
  const n = displayPatientName(currentPatient.value)
  return `患者健康档案 - ${n}`
})

const hasDetail = computed(() => {
  const d = detail.value
  return d && typeof d === 'object' && Object.keys(d).length > 0
})

function extractDetailPayload(res) {
  if (res == null) return {}
  if (typeof res === 'object' && !Array.isArray(res)) {
    const inner = res.data !== undefined ? res.data : res
    return inner && typeof inner === 'object' && !Array.isArray(inner) ? inner : {}
  }
  return {}
}

const allergyList = computed(() => {
  const raw = detail.value?.allergies ?? detail.value?.allergyHistory ?? detail.value?.allergy ?? ''
  if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean)
  if (raw == null) return []
  const s = String(raw).trim()
  if (!s) return []
  return s
    .split(/[,，;；、\n]/g)
    .map((x) => x.trim())
    .filter(Boolean)
})

function formatValue(v) {
  if (v === undefined || v === null || v === '') return '未录入'
  return String(v)
}

function formatValueNumberWithUnit(v, unit) {
  if (v === undefined || v === null || v === '') return '未录入'
  const n = Number(v)
  if (!Number.isFinite(n)) return '未录入'
  return `${n}${unit ? ' ' + unit : ''}`
}

async function openDrawer(row) {
  currentPatient.value = row
  drawerVisible.value = true
  detail.value = {}

  const userId = row?.userId ?? row?.id
  if (userId === undefined || userId === null || userId === '') return

  detailLoading.value = true
  try {
    const res = await request.get(`/patientProfile/detail/${encodeURIComponent(String(userId))}`)
    detail.value = extractDetailPayload(res)
  } catch {
    detail.value = {}
  } finally {
    detailLoading.value = false
  }
}

loadPatients()
</script>

<style scoped>
.patients-page {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.search-card,
.table-card {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
}

.search-card {
  margin-bottom: 14px;
}

.search-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.search-title {
  font-size: 16px;
  font-weight: 900;
  color: #0f172a;
  letter-spacing: 0.2px;
}

.search-sub {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}

.search-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 2px;
}

.name-cell {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.name {
  font-weight: 900;
  color: #0f172a;
}

.mono {
  font-variant-numeric: tabular-nums;
}

.empty {
  padding: 18px 0 6px;
}

.drawer-body {
  min-height: 240px;
}

.desc {
  border-radius: 12px;
  overflow: hidden;
}

.allergy-tag {
  margin-right: 8px;
  margin-bottom: 8px;
  font-weight: 850;
}
</style>
