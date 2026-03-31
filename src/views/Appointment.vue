<template>
  <div class="appt-page">
    <div class="page-head">
      <div class="head-left">
        <div class="icon-badge">
          <el-icon><Calendar /></el-icon>
        </div>
        <div class="head-text">
          <div class="head-title">专家排班与在线挂号</div>
          <div class="head-sub">选择专家，确认挂号后将自动扣减号源并刷新列表</div>
        </div>
      </div>
      <div class="head-right">
        <el-button :loading="loading" type="primary" plain @click="loadDoctors">
          <el-icon class="mr6"><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <el-row :gutter="16">
      <el-col
        v-for="doc in doctorList"
        :key="doc.id"
        :xs="24"
        :sm="12"
        :md="8"
        :lg="6"
        class="col"
      >
        <el-card class="doctor-card card-hover" shadow="hover">
          <div class="doc-top">
            <el-avatar :size="52" :src="doc.avatar" class="doc-avatar">
              {{ doc.name?.slice?.(0, 1) || '医' }}
            </el-avatar>
            <div class="doc-meta">
              <div class="doc-name">
                <span class="name">{{ doc.name }}</span>
                <el-tag size="small" effect="plain" type="info">{{ doc.title }}</el-tag>
              </div>
              <div class="doc-dept">
                <el-icon class="dept-icon"><OfficeBuilding /></el-icon>
                <span>{{ doc.department }}</span>
              </div>
            </div>
          </div>

          <div class="doc-mid">
            <div class="mid-row">
              <span class="k">擅长</span>
              <span class="v">{{ doc.specialty || '全科常见病、慢病管理、健康咨询' }}</span>
            </div>
            <div class="mid-row">
              <span class="k">出诊</span>
              <span class="v">{{ doc.scheduleText || '周一至周五 09:00-17:30' }}</span>
            </div>
          </div>

          <div class="doc-bottom">
            <el-tag :type="remainingTagType(doc.remaining)" effect="light" class="remain">
              剩余号源：{{ doc.remaining }}
            </el-tag>
            <el-button
              type="primary"
              :disabled="doc.remaining <= 0 || bookingId === doc.id"
              :loading="bookingId === doc.id"
              @click="onBook(doc)"
            >
              立即挂号
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-empty v-if="!loading && doctorList.length === 0" description="暂无可预约专家" />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import request from '@/utils/request'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Calendar, OfficeBuilding, Refresh } from '@element-plus/icons-vue'

const loading = ref(false)
const bookingId = ref(null)
const doctorList = ref([])

const mockDoctors = () => [
  {
    id: 101,
    name: '张宁',
    department: '全科医学科',
    title: '主任医师',
    avatar: '',
    remaining: 6,
    specialty: '社区常见病、慢病随访与健康管理',
    scheduleText: '周一/三/五 09:00-12:00'
  },
  {
    id: 102,
    name: '李然',
    department: '心血管内科',
    title: '副主任医师',
    avatar: '',
    remaining: 2,
    specialty: '高血压、冠心病、心悸胸闷评估',
    scheduleText: '周二/四 14:00-17:30'
  },
  {
    id: 103,
    name: '王一鸣',
    department: '内分泌科',
    title: '主治医师',
    avatar: '',
    remaining: 0,
    specialty: '糖尿病管理、血糖波动评估与用药调整',
    scheduleText: '周六 09:00-12:00'
  },
  {
    id: 104,
    name: '赵欣',
    department: '呼吸与危重症医学科',
    title: '主治医师',
    avatar: '',
    remaining: 4,
    specialty: '咳嗽、哮喘、慢阻肺随访管理',
    scheduleText: '周一至周五 10:00-16:00'
  }
]

function normalizeDoctors(data) {
  const list = Array.isArray(data) ? data : Array.isArray(data?.list) ? data.list : null
  if (!list) return mockDoctors()
  return list.map((d, idx) => ({
    id: d.id ?? d.doctorId ?? idx,
    name: d.name ?? d.doctorName ?? '未命名医生',
    department: d.department ?? d.deptName ?? '未知科室',
    title: d.title ?? d.jobTitle ?? '医师',
    avatar: d.avatar ?? d.avatarUrl ?? '',
    remaining: Number.isFinite(+((d.remaining ?? d.remain ?? d.left ?? d.quota) ?? 0))
      ? +((d.remaining ?? d.remain ?? d.left ?? d.quota) ?? 0)
      : 0,
    specialty: d.specialty ?? d.goodAt ?? '',
    scheduleText: d.scheduleText ?? d.schedule ?? ''
  }))
}

async function loadDoctors() {
  loading.value = true
  try {
    const res = await request.get('/api/appointment/list')
    doctorList.value = normalizeDoctors(res)
  } catch (e) {
    doctorList.value = mockDoctors()
  } finally {
    loading.value = false
  }
}

function remainingTagType(n) {
  if (n <= 0) return 'danger'
  if (n <= 3) return 'warning'
  return 'success'
}

async function onBook(doc) {
  try {
    await ElMessageBox.confirm(
      `确认对「${doc.name} · ${doc.department} · ${doc.title}」进行挂号吗？\n系统将为你锁定号源并提交预约。`,
      '二次确认',
      {
        confirmButtonText: '确认挂号',
        cancelButtonText: '再想想',
        type: 'warning',
        draggable: true
      }
    )
  } catch {
    return
  }

  bookingId.value = doc.id
  try {
    await request.post('/api/appointment/book?doctorId=' + encodeURIComponent(doc.id))
    ElMessage.success('挂号成功！已为你锁定号源')
    await loadDoctors()
  } catch (e) {
    // request.js 已经提示过错误，这里不重复报错
  } finally {
    bookingId.value = null
  }
}

onMounted(() => {
  loadDoctors()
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

.doctor-card {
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

.doc-top {
  display: flex;
  align-items: center;
  gap: 12px;
}
.doc-avatar {
  background: radial-gradient(circle at 30% 30%, rgba(64, 158, 255, 0.45), rgba(64, 158, 255, 0.12));
}
.doc-meta {
  flex: 1;
  min-width: 0;
}
.doc-name {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.name {
  font-weight: 900;
  color: #0f172a;
  font-size: 16px;
}
.doc-dept {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #64748b;
  font-size: 12px;
}
.dept-icon {
  color: #409eff;
}

.doc-mid {
  margin-top: 12px;
  padding: 10px 10px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid rgba(15, 23, 42, 0.06);
  display: grid;
  gap: 8px;
}
.mid-row {
  display: grid;
  grid-template-columns: 40px 1fr;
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

.doc-bottom {
  margin-top: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.remain {
  font-weight: 800;
}
</style>
