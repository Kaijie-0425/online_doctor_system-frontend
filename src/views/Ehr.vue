<template>
  <div class="ehr-page">
    <el-row :gutter="20">
      <!-- 左侧：健康档案卡片 -->
      <el-col :xs="24" :sm="24" :md="8">
        <el-card class="panel card-hover" shadow="hover">
          <template #header>
            <div class="card-header">
              <div class="title">
                <el-icon><User /></el-icon>
                <span>我的健康档案</span>
              </div>
              <el-button
                type="primary"
                size="small"
                text
                @click="openEditDialog"
              >
                编辑
              </el-button>
            </div>
          </template>

          <!-- 头像和姓名 -->
          <div class="profile-header">
            <el-avatar :size="80" class="avatar">
              {{ displayInitial }}
            </el-avatar>
            <div class="header-meta">
              <div class="real-name">{{ displayName }}</div>
              <div class="status-badge">
                <span class="badge-dot" />
                <span class="badge-text">档案已录入</span>
              </div>
            </div>
          </div>

          <!-- 详细信息描述列表 -->
          <el-descriptions class="profile-desc" :column="1" border>
            <el-descriptions-item label="身份证">
              {{ profile?.id_card || profile?.idCard || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="出生日期">
              {{ profile?.birthday || profile?.birthDate || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="血型">
              {{ profile?.blood_type || profile?.bloodType || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="身高 (cm)">
              {{ profile?.height || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="体重 (kg)">
              {{ profile?.weight || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="过敏史">
              {{ profile?.allergies || profile?.allergyHistory || '未录入' }}
            </el-descriptions-item>
            <el-descriptions-item label="紧急联系人">
              {{ profile?.emergency_contact_name || profile?.emergencyContactName || '未录入' }}
            </el-descriptions-item>
          </el-descriptions>
        </el-card>
      </el-col>

      <!-- 右侧：就诊记录时间轴 -->
      <el-col :xs="24" :sm="24" :md="16">
        <el-card class="panel card-hover" shadow="hover">
          <template #header>
            <div class="card-header">
              <div class="title">
                <el-icon><Document /></el-icon>
                <span>历史就诊/挂号记录</span>
              </div>
            </div>
          </template>

          <div class="records-body">
            <el-skeleton v-if="recordsLoading" :rows="6" animated />
            <el-empty v-else-if="recordsList.length === 0" description="暂无历史记录" />
            <el-timeline v-else class="records-timeline">
              <el-timeline-item
                v-for="item in recordsList"
                :key="item.id ?? JSON.stringify(item)"
                :timestamp="formatRecordTime(item)"
                placement="top"
                type="primary"
              >
                <el-card class="record-card" shadow="never">
                  <div class="record-title">
                    <span class="dept-name">
                      {{ item.department || item.deptName || '—' }}
                    </span>
                    <el-tag
                      v-if="item.status"
                      size="small"
                      effect="plain"
                      :type="getRecordStatusType(item.status)"
                    >
                      {{ item.status }}
                    </el-tag>
                  </div>
                  <div class="record-doctor">
                    {{ item.doctorName || item.doctor || '医生信息未录入' }}
                  </div>
                </el-card>
              </el-timeline-item>
            </el-timeline>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 编辑档案对话框 -->
    <el-dialog
      v-model="editDialogVisible"
      title="编辑健康档案"
      width="600px"
      @close="resetEditForm"
    >
      <el-form
        ref="editFormRef"
        :model="editForm"
        label-width="120px"
        class="edit-form"
      >
        <el-form-item label="身份证">
          <el-input
            v-model="editForm.id_card"
            placeholder="请输入身份证号"
            maxlength="18"
          />
        </el-form-item>
        <el-form-item label="出生日期">
          <el-date-picker
            v-model="editForm.birthday"
            type="date"
            placeholder="选择出生日期"
          />
        </el-form-item>
        <el-form-item label="血型">
          <el-select
            v-model="editForm.blood_type"
            placeholder="请选择血型"
            clearable
          >
            <el-option label="O" value="O" />
            <el-option label="A" value="A" />
            <el-option label="B" value="B" />
            <el-option label="AB" value="AB" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="身高 (cm)">
          <el-input-number
            v-model.number="editForm.height"
            :min="0"
            :max="300"
            placeholder="请输入身高"
          />
        </el-form-item>
        <el-form-item label="体重 (kg)">
          <el-input-number
            v-model.number="editForm.weight"
            :min="0"
            :max="500"
            placeholder="请输入体重"
          />
        </el-form-item>
        <el-form-item label="过敏史">
          <el-input
            v-model="editForm.allergies"
            type="textarea"
            placeholder="请输入过敏史（如无则留空）"
            rows="3"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="紧急联系人">
          <el-input
            v-model="editForm.emergency_contact_name"
            placeholder="请输入紧急联系人或信息"
            maxlength="100"
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="editDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitEditForm" :loading="submitLoading">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import request from '@/utils/request'
import { Document, User } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

// 档案数据
const profile = ref(null)
const recordsList = ref([])

// 加载状态
const recordsLoading = ref(false)

// 编辑对话框
const editDialogVisible = ref(false)
const submitLoading = ref(false)
const editFormRef = ref(null)

const editForm = ref({
  id_card: '',
  birthday: '',
  blood_type: '',
  height: null,
  weight: null,
  allergies: '',
  emergency_contact_name: ''
})

// 计算属性：显示的名字（优先使用localStorage中的username）
const displayName = computed(() => {
  // 优先从localStorage获取username
  const storedUsername = localStorage.getItem('username')
  if (storedUsername) return storedUsername

  // 其次从profile中获取
  if (!profile.value) return '用户'
  return profile.value.userName || profile.value.real_name || profile.value.realName || '用户'
})

// 计算属性：头像首字母
const displayInitial = computed(() => {
  const name = displayName.value
  if (!name || name === '用户') return '患'
  return String(name).slice(0, 1)
})

// 获取档案
async function loadProfile() {
  try {
    const res = await request.get('/api/ehr/profile/my')
    profile.value = res.data || res
  } catch (err) {
    console.error('获取档案失败:', err)
    profile.value = null
  }
}

// 获取历史记录
async function loadRecords() {
  recordsLoading.value = true
  try {
    const res = await request.get('/api/patient/records/my')
    recordsList.value = Array.isArray(res.data) ? res.data : (Array.isArray(res) ? res : [])
  } catch (err) {
    console.error('获取历史记录失败:', err)
    recordsList.value = []
  } finally {
    recordsLoading.value = false
  }
}

// 打开编辑对话框
function openEditDialog() {
  if (profile.value) {
    editForm.value = {
      id_card: profile.value.id_card || profile.value.idCard || '',
      birthday: profile.value.birthday || profile.value.birthDate || '',
      blood_type: profile.value.blood_type || profile.value.bloodType || '',
      height: profile.value.height || null,
      weight: profile.value.weight || null,
      allergies: profile.value.allergies || profile.value.allergyHistory || '',
      emergency_contact_name: profile.value.emergency_contact_name || profile.value.emergencyContact || ''
    }
  }
  editDialogVisible.value = true
}

// 重置表单
function resetEditForm() {
  editForm.value = {
    id_card: '',
    birthday: '',
    blood_type: '',
    height: null,
    weight: null,
    allergies: '',
    emergency_contact_name: ''
  }
}

// 提交编辑
async function submitEditForm() {
  submitLoading.value = true
  try {
    await request.post('/api/ehr/profile/my', editForm.value)
    ElMessage.success('档案更新成功')
    editDialogVisible.value = false
    // 重新加载档案
    await loadProfile()
  } catch (err) {
    console.error('更新档案失败:', err)
  } finally {
    submitLoading.value = false
  }
}

// 格式化记录时间
function formatRecordTime(item) {
  return item.visitTime || item.visit_time || item.appointmentTime || item.createTime || '—'
}

// 获取记录状态的标签类型
function getRecordStatusType(status) {
  if (!status) return 'info'
  if (status.includes('已完成') || status.includes('已就诊')) return 'success'
  if (status.includes('已取消') || status.includes('未就诊')) return 'info'
  return 'warning'
}

// 页面挂载时加载数据
onMounted(() => {
  loadProfile()
  loadRecords()
})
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

/* 左侧档案卡片样式 */
.profile-header {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.06);
}

.avatar {
  background: radial-gradient(circle at 30% 30%, rgba(64, 158, 255, 0.45), rgba(64, 158, 255, 0.12));
  color: #fff;
  font-weight: 800;
  font-size: 28px;
  flex-shrink: 0;
}

.header-meta {
  flex: 1;
}

.real-name {
  font-size: 20px;
  font-weight: 900;
  color: #0f172a;
  line-height: 1.2;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 4px 12px;
  background: rgba(103, 194, 58, 0.08);
  border-radius: 12px;
  font-size: 12px;
  color: #67c23a;
}

.badge-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #67c23a;
}

.badge-text {
  font-weight: 600;
}

.profile-desc {
  margin-bottom: 0;
}

.profile-desc :deep(.el-descriptions__header) {
  margin-bottom: 0;
}

.profile-desc :deep(.el-descriptions__body) {
  margin-top: 0;
}

.profile-desc :deep(.el-descriptions-item__label) {
  color: #64748b;
  font-weight: 700;
  font-size: 13px;
  width: 100px;
}

.profile-desc :deep(.el-descriptions-item__content) {
  color: #0f172a;
  font-weight: 600;
}

/* 右侧记录卡片样式 */
.records-body {
  padding-top: 4px;
  min-height: 300px;
}

.records-timeline {
  padding: 4px 0;
}

.record-card {
  border-radius: 12px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
  padding: 14px !important;
}

.record-card :deep(.el-card__body) {
  padding: 0;
}

.record-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-weight: 800;
  color: #0f172a;
  margin-bottom: 8px;
}

.dept-name {
  letter-spacing: 0.2px;
  font-size: 15px;
}

.record-doctor {
  color: #64748b;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
}

/* 编辑表单样式 */
.edit-form {
  margin-top: 12px;
}

.edit-form :deep(.el-form-item) {
  margin-bottom: 18px;
}

.edit-form :deep(.el-input__wrapper) {
  border-color: rgba(15, 23, 42, 0.12);
}

.edit-form :deep(.el-input:hover .el-input__wrapper) {
  border-color: #409eff;
}
</style>
