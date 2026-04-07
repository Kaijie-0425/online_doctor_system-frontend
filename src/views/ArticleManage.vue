<template>
  <div class="article-manage">
    <!-- 顶部工具栏 -->
    <div class="toolbar">
      <div class="toolbar-left">
        <el-select
          v-model="selectedCategory"
          placeholder="选择分类"
          clearable
          class="category-select"
          @change="handleCategoryChange"
        >
          <el-option label="全部分类" value="" />
          <el-option label="健康科普" value="health_tips" />
          <el-option label="疾病预防" value="disease_prevention" />
          <el-option label="中心动态" value="center_news" />
        </el-select>
      </div>

      <div class="toolbar-right">
        <!-- 仅医生和管理员显示发布按钮 -->
        <el-button
          v-if="canPublish"
          type="primary"
          @click="showPublishDialog = true"
        >
          <el-icon><Plus /></el-icon>
          <span>发布资讯</span>
        </el-button>
      </div>
    </div>

    <!-- 资讯列表 -->
    <div class="list-container">
      <el-table
        :data="articles"
        v-loading="loading"
        style="width: 100%"
        stripe
        border
        class="article-table"
      >
        <el-table-column prop="title" label="标题" min-width="200" />

        <el-table-column label="分类" width="120">
          <template #default="{ row }">
            <el-tag :type="getCategoryTagType(row.category)">
              {{ getCategoryName(row.category) }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="发布人" width="120">
          <template #default="{ row }">
            {{ row.author }}
          </template>
        </el-table-column>

        <el-table-column prop="createTime" label="发布时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createTime) }}
          </template>
        </el-table-column>

        <el-table-column prop="viewCount" label="浏览数" width="100" />

        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleReadDetails(row.id)"
            >
              阅读详情
            </el-button>

            <!-- 仅医生和管理员显示删除按钮 -->
            <el-button
              v-if="canPublish"
              type="danger"
              link
              size="small"
              @click="handleDelete(row.id)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>

        <!-- 空状态 -->
        <template #empty>
          <div class="empty-state">
            <el-icon class="empty-icon"><DocumentCopy /></el-icon>
            <p>暂无资讯数据</p>
          </div>
        </template>
      </el-table>
    </div>

    <!-- 发布资讯弹窗 -->
    <el-dialog
      v-model="showPublishDialog"
      title="发布资讯"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form
        ref="publishFormRef"
        :model="publishForm"
        :rules="publishRules"
        label-position="top"
      >
        <el-form-item label="标题" prop="title">
          <el-input
            v-model="publishForm.title"
            placeholder="请输入资讯标题"
            maxlength="100"
            show-word-limit
          />
        </el-form-item>

        <el-form-item label="分类" prop="category">
          <el-select
            v-model="publishForm.category"
            placeholder="请选择分类"
          >
            <el-option label="健康科普" value="health_tips" />
            <el-option label="疾病预防" value="disease_prevention" />
            <el-option label="中心动态" value="center_news" />
          </el-select>
        </el-form-item>

        <el-form-item label="正文内容" prop="content">
          <el-input
            v-model="publishForm.content"
            type="textarea"
            placeholder="请输入资讯内容"
            :rows="12"
            maxlength="5000"
            show-word-limit
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <el-button @click="showPublishDialog = false">取消</el-button>
        <el-button
          type="primary"
          :loading="publishLoading"
          @click="handlePublish"
        >
          发布
        </el-button>
      </template>
    </el-dialog>

    <!-- 阅读详情弹窗 -->
    <el-dialog
      v-model="showDetailsDialog"
      :title="detailsData.title"
      width="700px"
      :close-on-click-modal="false"
      class="details-dialog"
    >
      <div v-loading="detailsLoading" class="details-content">
        <!-- 标题 -->
        <div class="details-header">
          <h2 class="details-title">{{ detailsData.title }}</h2>
          <div class="details-meta">
            <span class="author">作者：{{ detailsData.author }}</span>
            <span class="time">{{ formatTime(detailsData.createTime) }}</span>
            <span class="views">浏览：{{ detailsData.viewCount }}</span>
          </div>
          <el-divider />
        </div>

        <!-- 正文内容 -->
        <div class="details-body">
          <p v-for="(para, idx) in detailsData.contentParagraphs" :key="idx" class="content-para">
            {{ para }}
          </p>
        </div>
      </div>

      <template #footer>
        <el-button @click="showDetailsDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, DocumentCopy } from '@element-plus/icons-vue'
import request from '@/utils/request'

// ==================== 权限控制 ====================
const roleType = ref(Number(localStorage.getItem('roleType') || 2))

const canPublish = computed(() => {
  // 0: 管理员, 1: 医生, 2: 居民
  // 只有管理员和医生能发布
  return roleType.value === 0 || roleType.value === 1
})

// ==================== 列表相关 ====================
const articles = ref([])
const loading = ref(false)
const selectedCategory = ref('')

// ==================== 分类相关 ====================
const categoryMap = {
  health_tips: { name: '健康科普', type: 'success' },
  disease_prevention: { name: '疾病预防', type: 'warning' },
  center_news: { name: '中心动态', type: 'info' }
}

const getCategoryName = (category) => {
  return categoryMap[category]?.name || category
}

const getCategoryTagType = (category) => {
  return categoryMap[category]?.type || 'info'
}

// ==================== 发布弹窗相关 ====================
const showPublishDialog = ref(false)
const publishFormRef = ref()
const publishLoading = ref(false)

const publishForm = reactive({
  title: '',
  category: '',
  content: ''
})

const publishRules = {
  title: [
    { required: true, message: '请输入标题', trigger: 'blur' },
    { min: 2, max: 100, message: '标题长度在 2 到 100 个字符', trigger: 'blur' }
  ],
  category: [{ required: true, message: '请选择分类', trigger: 'change' }],
  content: [
    { required: true, message: '请输入内容', trigger: 'blur' },
    { min: 10, max: 5000, message: '内容长度在 10 到 5000 个字符', trigger: 'blur' }
  ]
}

// ==================== 详情弹窗相关 ====================
const showDetailsDialog = ref(false)
const detailsLoading = ref(false)
const detailsData = reactive({
  id: '',
  title: '',
  category: '',
  author: '',
  createTime: '',
  content: '',
  contentParagraphs: [],
  viewCount: 0
})

// ==================== 格式化函数 ====================
const formatTime = (timestamp) => {
  if (!timestamp) return '-'
  const date = new Date(timestamp)
  return date.toLocaleDateString('zh-CN') + ' ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
}

// ==================== 数据获取 ====================
const fetchArticles = async () => {
  loading.value = true
  try {
    const params = {}
    if (selectedCategory.value) {
      params.category = selectedCategory.value
    }

    const res = await request.get('/api/article/list', { params })

    let data = []
    if (Array.isArray(res.data)) {
      data = res.data
    } else if (Array.isArray(res)) {
      data = res
    } else {
      articles.value = []
      ElMessage.warning('返回的数据格式不正确')
      return
    }

    // 重要：将 ID 转换为字符串，防止大数字精度丢失
    let processedArticles = data.map(item => ({
      ...item,
      id: String(item.id)
    }))

    // 获取每篇文章的作者信息
    processedArticles = await Promise.all(
      processedArticles.map(async (article) => {
        if (article.authorId != null) {
          try {
            const userRes = await request.get(`/api/admin/user/${article.authorId}`)
            const user = userRes.data || userRes
            article.author = user.username || user.realName || `用户${article.authorId}`
          } catch (err) {
            console.warn(`获取作者信息失败 (ID: ${article.authorId}):`, err)
            article.author = `用户${article.authorId}`
          }
        } else {
          article.author = '未知作者'
        }
        return article
      })
    )

    articles.value = processedArticles

    if (articles.value.length > 0) {
      console.log('列表数据结构:', articles.value[0])
    }
  } catch (err) {
    console.error('获取资讯列表失败:', err)
    articles.value = []
  } finally {
    loading.value = false
  }
}

const fetchArticleDetails = async (id) => {
  detailsLoading.value = true
  try {
    const res = await request.get(`/api/article/${id}`)

    const data = res.data || res
    detailsData.id = data.id
    detailsData.title = data.title
    detailsData.category = data.category
    detailsData.createTime = data.createTime
    detailsData.viewCount = data.viewCount || 0

    // 根据 authorId 获取作者信息
    if (data.authorId != null) {
      try {
        const userRes = await request.get(`/api/admin/user/${data.authorId}`)
        const user = userRes.data || userRes
        detailsData.author = user.username || user.realName || `用户${data.authorId}`
      } catch (err) {
        console.warn(`获取作者信息失败 (ID: ${data.authorId}):`, err)
        detailsData.author = `用户${data.authorId}`
      }
    } else {
      detailsData.author = '未知作者'
    }

    // 按换行符分割内容，显示为多个段落
    const content = data.content || ''
    detailsData.contentParagraphs = content
      .split('\n')
      .filter((line) => line.trim().length > 0)
  } catch (err) {
    console.error('获取资讯详情失败:', err)
    ElMessage.error('获取详情失败')
  } finally {
    detailsLoading.value = false
  }
}

// ==================== 事件处理 ====================
const handleCategoryChange = () => {
  fetchArticles()
}

const handlePublish = async () => {
  if (!publishFormRef.value) return

  const valid = await publishFormRef.value.validate().catch(() => false)
  if (!valid) return

  publishLoading.value = true
  try {
    await request.post('/api/article/publish', {
      title: publishForm.title,
      category: publishForm.category,
      content: publishForm.content
    })

    ElMessage.success('发布成功')
    showPublishDialog.value = false

    // 重置表单
    publishForm.title = ''
    publishForm.category = ''
    publishForm.content = ''
    publishFormRef.value?.resetFields()

    // 刷新列表
    fetchArticles()
  } catch (err) {
    console.error('发布失败:', err)
  } finally {
    publishLoading.value = false
  }
}

const handleReadDetails = async (id) => {
  showDetailsDialog.value = true
  await fetchArticleDetails(id)
}

const handleDelete = async (id) => {
  try {
    await ElMessageBox.confirm('确定要删除这篇资讯吗？', '警告', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })

    await request.delete(`/api/article/${id}`)
    ElMessage.success('删除成功')
    fetchArticles()
  } catch (err) {
    if (err === 'cancel') {
      // 用户取消了对话框
      return
    }
    console.error('删除失败:', err)
  }
}

// ==================== 初始化 ====================
onMounted(() => {
  fetchArticles()
})
</script>

<style scoped>
.article-manage {
  padding: 20px;
  background: #f5f7fa;
  min-height: 100vh;
}

/* ==================== 工具栏 ==================== */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 20px;
}

.toolbar-left {
  flex: 0 0 auto;
}

.category-select {
  width: 200px;
}

.toolbar-right {
  flex: 1;
  text-align: right;
}

/* ==================== 列表容器 ==================== */
.list-container {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
}

.article-table {
  --el-table-border-color: #ebeef5;
}

:deep(.el-table__header) {
  background-color: #f8f9fa;
}

:deep(.el-table__body tr:hover > td) {
  background-color: #f0f9ff !important;
}

/* ==================== 空状态 ==================== */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: #909399;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
  color: #c0c4cc;
}

.empty-state p {
  margin: 0;
  font-size: 14px;
}

/* ==================== 详情弹窗 ==================== */
:deep(.details-dialog .el-dialog__body) {
  padding: 32px;
  background: #f8f9fa;
}

.details-content {
  background: white;
  border-radius: 8px;
  padding: 32px;
}

.details-header {
  margin-bottom: 28px;
  text-align: center;
}

.details-title {
  margin: 0 0 12px 0;
  font-size: 28px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.4;
}

.details-meta {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 24px;
  margin-bottom: 20px;
  font-size: 13px;
  color: #909399;
  flex-wrap: wrap;
}

.details-meta .author,
.details-meta .time,
.details-meta .views {
  display: flex;
  align-items: center;
}

:deep(.details-content .el-divider) {
  margin: 0;
  background-color: #e4e7eb;
}

.details-body {
  color: #333;
  line-height: 1.8;
  font-size: 15px;
}

.content-para {
  margin: 16px 0;
  text-align: justify;
  text-indent: 2em;
  white-space: pre-wrap;
  word-break: break-word;
}

.content-para:first-child {
  margin-top: 0;
}

.content-para:last-child {
  margin-bottom: 0;
}

/* ==================== 响应式 ==================== */
@media (max-width: 768px) {
  .article-manage {
    padding: 12px;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .toolbar-left,
  .toolbar-right {
    width: 100%;
    text-align: left;
  }

  .toolbar-right {
    text-align: right;
  }

  .category-select {
    width: 100%;
  }

  :deep(.el-table) {
    font-size: 13px;
  }
}
</style>
