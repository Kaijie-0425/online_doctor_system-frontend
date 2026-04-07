<template>
  <div class="schedule-page">
    <el-card class="toolbar" shadow="never">
      <div class="toolbar-row">
        <div class="title">
          <div class="title-main">我的排班</div>
          <div class="title-sub">管理出诊班次与号源，发布后将对居民端实时可见</div>
        </div>
        <el-button type="primary" @click="openPublishDialog">
          发布排班
        </el-button>
      </div>
    </el-card>

    <el-card class="table-card" shadow="never">
      <el-table v-loading="listLoading" :data="scheduleList" stripe style="width: 100%">
        <el-table-column prop="scheduleDate" label="排班日期" min-width="140" />

        <el-table-column label="班次" min-width="110">
          <template #default="{ row }">
            <el-tag :type="shiftTagType(row.shiftType)" effect="light">
              {{ shiftText(row.shiftType) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="号源情况" min-width="140">
          <template #default="{ row }">
            <span class="quota">{{ row.availableCapacity }} / {{ row.maxCapacity }}</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" min-width="120">
          <template #default="{ row }">
            <el-tag v-if="Number(row.availableCapacity) === 0" type="danger" effect="light">
              已满诊
            </el-tag>
            <el-tag v-else type="success" effect="light">可预约</el-tag>
          </template>
        </el-table-column>
      </el-table>

      <el-empty
        v-if="!listLoading && scheduleList.length === 0"
        description="暂无排班记录"
        class="empty"
      />
    </el-card>

    <el-dialog v-model="publishDialogVisible" title="发布排班" width="520px" :close-on-click-modal="false">
      <el-form ref="publishFormRef" :model="publishForm" :rules="publishRules" label-width="92px">
        <el-form-item label="排班日期" prop="scheduleDate">
          <el-date-picker
            v-model="publishForm.scheduleDate"
            type="date"
            placeholder="选择日期"
            value-format="YYYY-MM-DD"
            :disabled-date="disableBeforeToday"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="班次" prop="shiftType">
          <el-select v-model="publishForm.shiftType" placeholder="选择班次" style="width: 100%">
            <el-option label="上午" :value="1" />
            <el-option label="下午" :value="2" />
            <el-option label="全天" :value="3" />
          </el-select>
        </el-form-item>

        <el-form-item label="放号总数" prop="maxCapacity">
          <el-input-number
            v-model="publishForm.maxCapacity"
            :min="1"
            :max="500"
            :step="1"
            step-strictly
            controls-position="right"
            style="width: 100%"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button :disabled="saveLoading" @click="publishDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saveLoading" @click="onPublishConfirm">
          确认发布
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { nextTick, onMounted, reactive, ref } from 'vue'
import request from '@/utils/request'
import { ElMessage } from 'element-plus'

const listLoading = ref(false)
const saveLoading = ref(false)
const scheduleList = ref([])

function extractScheduleListPayload(res) {
  if (res == null) return []
  if (Array.isArray(res)) return res
  const inner = res.data !== undefined ? res.data : res
  if (Array.isArray(inner)) return inner
  if (Array.isArray(inner?.list)) return inner.list
  if (Array.isArray(inner?.records)) return inner.records
  if (Array.isArray(inner?.rows)) return inner.rows
  return []
}

function normalizeScheduleList(res) {
  const list = extractScheduleListPayload(res)
  return list.map((d, idx) => {
    const shiftType = Number(d.shiftType ?? d.shift ?? 1)
    const maxCapacity = Number(d.maxCapacity ?? d.capacity ?? d.max ?? 0)
    const availableCapacity = Number(d.availableCapacity ?? d.available ?? d.left ?? 0)
    return {
      ...d,
      id: d.id ?? `${d.scheduleDate ?? idx}-${shiftType}-${idx}`,
      scheduleDate: d.scheduleDate ?? d.date ?? '',
      shiftType: Number.isFinite(shiftType) ? shiftType : 1,
      maxCapacity: Number.isFinite(maxCapacity) ? maxCapacity : 0,
      availableCapacity: Number.isFinite(availableCapacity) ? availableCapacity : 0
    }
  })
}

async function loadScheduleList() {
  listLoading.value = true
  try {
    const res = await request.get('/api/schedule/my')
    scheduleList.value = normalizeScheduleList(res)
  } catch {
    scheduleList.value = []
  } finally {
    listLoading.value = false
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

function disableBeforeToday(time) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return time.getTime() < today.getTime()
}

const publishDialogVisible = ref(false)
const publishFormRef = ref()
const publishForm = reactive({
  scheduleDate: '',
  shiftType: 1,
  maxCapacity: 20
})

const publishRules = {
  scheduleDate: [{ required: true, message: '请选择排班日期', trigger: 'change' }],
  shiftType: [{ required: true, message: '请选择班次', trigger: 'change' }],
  maxCapacity: [{ required: true, message: '请输入放号总数', trigger: 'blur' }]
}

function resetPublishForm() {
  publishForm.scheduleDate = ''
  publishForm.shiftType = 1
  publishForm.maxCapacity = 20
}

async function openPublishDialog() {
  resetPublishForm()
  publishDialogVisible.value = true
  await nextTick()
  publishFormRef.value?.clearValidate?.()
}

async function onPublishConfirm() {
  try {
    await publishFormRef.value?.validate?.()
  } catch {
    return
  }

  saveLoading.value = true
  try {
    await request.post('/api/schedule/save', {
      scheduleDate: publishForm.scheduleDate,
      shiftType: publishForm.shiftType,
      maxCapacity: publishForm.maxCapacity
    })
    ElMessage.success('发布成功')
    publishDialogVisible.value = false
    await loadScheduleList()
  } catch {
    // request.js 已经统一提示错误
  } finally {
    saveLoading.value = false
  }
}

onMounted(() => {
  loadScheduleList()
})
</script>

<style scoped>
.schedule-page {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
}

.toolbar {
  border-radius: 14px;
  margin-bottom: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title-main {
  font-size: 16px;
  font-weight: 800;
  color: #0f172a;
  letter-spacing: 0.2px;
}

.title-sub {
  margin-top: 6px;
  font-size: 12px;
  color: #64748b;
}

.table-card {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
}

.quota {
  font-variant-numeric: tabular-nums;
  color: #0f172a;
}

.empty {
  padding: 18px 0 4px;
}
</style>

