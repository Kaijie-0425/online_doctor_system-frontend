<template>
  <div class="user-manage">
    <el-card class="panel search-panel" shadow="hover">
      <div class="search-row">
        <div class="search-left">
          <el-input
            v-model="queryForm.keyword"
            class="w260"
            clearable
            placeholder="搜索用户名 / 姓名"
            @keyup.enter="handleSearch"
          />
          <el-select v-model="queryForm.roleType" class="w180" clearable placeholder="按角色筛选">
            <el-option :value="0" label="管理员" />
            <el-option :value="1" label="医生" />
            <el-option :value="2" label="居民" />
          </el-select>
          <el-button type="primary" :loading="tableLoading" @click="handleSearch">搜索</el-button>
        </div>
        <div class="search-right">
          <el-button class="btn-add" type="primary" @click="openCreate">新增用户</el-button>
        </div>
      </div>
    </el-card>

    <el-card class="panel table-panel" shadow="hover">
      <div class="table-head">
        <div class="title">用户列表</div>
        <div class="hint">仅管理员可操作用户与角色权限</div>
      </div>

      <el-table v-loading="tableLoading" :data="tableData" class="table" stripe>
        <el-table-column prop="id" label="ID" width="90" />
        <el-table-column prop="username" label="账号" min-width="140" show-overflow-tooltip />
        <el-table-column prop="realName" label="真实姓名" min-width="140" show-overflow-tooltip />
        <el-table-column label="角色" width="120">
          <template #default="{ row }">
            <el-tag :type="roleTagType(row.roleType)" effect="light">
              {{ roleLabel(row.roleType) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="phone" label="联系电话" min-width="160" show-overflow-tooltip />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openEdit(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="queryForm.pageNum"
          v-model:page-size="queryForm.pageSize"
          background
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          :page-sizes="[10, 20, 50, 100]"
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>

    <el-dialog
      v-model="dialogVisible"
      :title="dialogMode === 'create' ? '新增用户' : '编辑用户'"
      width="560px"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="92px" class="form">
        <el-form-item label="账号" prop="username">
          <el-input v-model="form.username" placeholder="请输入账号" autocomplete="off" />
        </el-form-item>

        <el-form-item v-if="dialogMode === 'create'" label="密码" prop="password">
          <el-input v-model="form.password" placeholder="请输入初始密码" show-password autocomplete="new-password" />
        </el-form-item>

        <el-form-item label="姓名" prop="realName">
          <el-input v-model="form.realName" placeholder="请输入真实姓名" autocomplete="off" />
        </el-form-item>

        <el-form-item label="角色" prop="roleType">
          <el-radio-group v-model="form.roleType">
            <el-radio :value="0">管理员</el-radio>
            <el-radio :value="1">医生</el-radio>
            <el-radio :value="2">居民</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="手机号" prop="phone">
          <el-input v-model="form.phone" placeholder="请输入联系电话" autocomplete="off" />
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="dialog-foot">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitLoading" @click="handleSubmit">保存</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import request from '@/utils/request'

const tableLoading = ref(false)
const submitLoading = ref(false)
const tableData = ref([])
const total = ref(0)

const queryForm = reactive({
  keyword: '',
  roleType: undefined,
  pageNum: 1,
  pageSize: 10
})

function normalizePageResult(res) {
  if (Array.isArray(res)) return { records: res, total: res.length }
  if (res && typeof res === 'object') {
    const records = res.records || res.list || res.rows || res.data || []
    const t = res.total ?? res.count ?? res.totalCount ?? (Array.isArray(records) ? records.length : 0)
    return { records: Array.isArray(records) ? records : [], total: Number(t) || 0 }
  }
  return { records: [], total: 0 }
}

async function fetchPage() {
  if (tableLoading.value) return
  tableLoading.value = true
  try {
    const params = {
      ...queryForm,
      keyword: queryForm.keyword?.trim?.() || '',
      roleType: queryForm.roleType === undefined || queryForm.roleType === null ? undefined : Number(queryForm.roleType)
    }
    const res = await request.get('/api/admin/user/page', { params })
    const page = normalizePageResult(res)
    tableData.value = page.records
    total.value = page.total
  } catch {
    tableData.value = []
    total.value = 0
  } finally {
    tableLoading.value = false
  }
}

function handleSearch() {
  queryForm.pageNum = 1
  fetchPage()
}

function handlePageChange() {
  fetchPage()
}

function handleSizeChange() {
  queryForm.pageNum = 1
  fetchPage()
}

const dialogVisible = ref(false)
const dialogMode = ref('create') // create | edit
const formRef = ref()

const emptyForm = () => ({
  id: undefined,
  username: '',
  password: '',
  realName: '',
  roleType: 2,
  phone: ''
})

const form = reactive(emptyForm())

function rulesFactory(mode) {
  return {
    username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
    password:
      mode === 'create' ? [{ required: true, message: '请输入密码', trigger: 'blur' }] : [],
    roleType: [{ required: true, message: '请选择角色', trigger: 'change' }]
  }
}

const rules = ref(rulesFactory('create'))

function openCreate() {
  dialogMode.value = 'create'
  rules.value = rulesFactory('create')
  Object.assign(form, emptyForm())
  dialogVisible.value = true
}

function openEdit(row) {
  dialogMode.value = 'edit'
  rules.value = rulesFactory('edit')
  Object.assign(form, emptyForm(), {
    id: row?.id,
    username: row?.username ?? '',
    realName: row?.realName ?? '',
    roleType: row?.roleType ?? 2,
    phone: row?.phone ?? ''
  })
  dialogVisible.value = true
}

function roleLabel(rt) {
  const r = Number(rt)
  if (r === 0) return 'Admin'
  if (r === 1) return '医生'
  if (r === 2) return '患者'
  return '未知'
}

function roleTagType(rt) {
  const r = Number(rt)
  if (r === 0) return 'danger'
  if (r === 1) return 'primary'
  if (r === 2) return 'success'
  return 'info'
}

async function handleSubmit() {
  if (submitLoading.value) return
  const ok = await formRef.value?.validate?.().catch(() => false)
  if (!ok) return

  submitLoading.value = true
  try {
    const payload = {
      id: form.id,
      username: String(form.username || '').trim(),
      realName: String(form.realName || '').trim(),
      roleType: Number(form.roleType),
      phone: String(form.phone || '').trim()
    }

    if (dialogMode.value === 'create') {
      await request.post('/api/admin/user', { ...payload, password: form.password })
      ElMessage.success('新增成功')
      dialogVisible.value = false
      queryForm.pageNum = 1
      fetchPage()
      return
    }

    await request.put('/api/admin/user', payload)
    ElMessage.success('保存成功')
    dialogVisible.value = false
    fetchPage()
  } catch {
    // 统一拦截器已弹错，这里仅兜底
  } finally {
    submitLoading.value = false
  }
}

async function handleDelete(row) {
  const id = row?.id
  if (id === undefined || id === null || String(id).trim() === '') return

  try {
    await ElMessageBox.confirm(
      `确认删除用户「${row?.username ?? id}」吗？此操作不可恢复。`,
      '删除确认',
      { type: 'warning', confirmButtonText: '删除', confirmButtonClass: 'is-danger', cancelButtonText: '取消' }
    )
  } catch {
    return
  }

  try {
    tableLoading.value = true
    await request.delete('/api/admin/user/' + encodeURIComponent(id))
    ElMessage.success('删除成功')

    const remaining = Math.max(0, total.value - 1)
    const maxPage = Math.max(1, Math.ceil(remaining / queryForm.pageSize))
    if (queryForm.pageNum > maxPage) queryForm.pageNum = maxPage
    fetchPage()
  } catch {
    // 统一拦截器已弹错，这里仅兜底
  } finally {
    tableLoading.value = false
  }
}

onMounted(() => {
  fetchPage()
})
</script>

<style scoped>
.user-manage {
  padding: 16px;
  background: linear-gradient(180deg, #f5f7fa 0%, #eef2f7 100%);
  min-height: calc(100vh - 56px);
  display: grid;
  gap: 16px;
}

.panel {
  border-radius: 14px;
  border: 1px solid rgba(15, 23, 42, 0.06);
  backdrop-filter: blur(6px);
}

.search-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.search-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.search-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.w260 {
  width: 260px;
}
.w180 {
  width: 180px;
}

.btn-add {
  background: linear-gradient(135deg, #409eff, #67c23a);
  border: none;
}

.table-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
}

.title {
  font-weight: 900;
  color: #0f172a;
  font-size: 14px;
}

.hint {
  color: #64748b;
  font-size: 12px;
}

.table {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(15, 23, 42, 0.06);
}

.pager {
  display: flex;
  justify-content: flex-end;
  padding-top: 14px;
}

.dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
