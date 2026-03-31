<template>
  <div class="login-page">
    <div class="bg-grid" />
    <div class="bg-glow" />

    <div class="login-center">
      <el-card class="login-card" shadow="always">
        <div class="brand">
          <div class="brand-mark">
            <div class="mark-core" />
            <div class="mark-ring" />
          </div>
          <div class="brand-text">
            <div class="brand-title">家庭医生在线服务系统</div>
            <div class="brand-subtitle">社区医疗 · 智能分诊 · 在线问诊</div>
          </div>
        </div>

        <el-form
          ref="formRef"
          class="form"
          :model="form"
          :rules="rules"
          label-position="top"
          @submit.prevent
        >
          <el-form-item label="用户名" prop="username">
            <el-input v-model="form.username" placeholder="请输入用户名" autocomplete="username" />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              placeholder="请输入密码"
              type="password"
              show-password
              autocomplete="current-password"
              @keyup.enter="onLogin"
            />
          </el-form-item>

          <el-button class="login-btn" type="primary" :loading="loading" @click="onLogin">
            登录
          </el-button>

          <div class="tips">
            <span class="dot" />
            Token 将自动注入请求头，演示更丝滑
          </div>
        </el-form>
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'

const router = useRouter()

const formRef = ref()
const loading = ref(false)

// 严格契约：只包含 username / password，绝不添加 role
const form = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const onLogin = async () => {
  if (loading.value) return
  const valid = await formRef.value?.validate?.().catch(() => false)
  if (!valid) return

  loading.value = true
  try {
    const res = await request.post('/api/auth/login', {
      username: form.username,
      password: form.password
    })

    // 关键契约：后端返回纯字符串 JWT Token
    localStorage.setItem('token', res)
    ElMessage.success('登录成功')
    router.push('/')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  position: relative;
  overflow: hidden;
  background: radial-gradient(1200px 600px at 25% 20%, rgba(64, 158, 255, 0.55), transparent 55%),
    radial-gradient(900px 500px at 80% 75%, rgba(103, 194, 58, 0.25), transparent 55%),
    linear-gradient(135deg, #0b3a7d 0%, #0a2b5f 35%, #071a3a 100%);
  display: grid;
  place-items: center;
}

.bg-grid {
  position: absolute;
  inset: -120px;
  background-image: linear-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: 48px 48px;
  transform: rotate(8deg);
  filter: blur(0.2px);
  opacity: 0.25;
  pointer-events: none;
}

.bg-glow {
  position: absolute;
  inset: 0;
  background: radial-gradient(800px 500px at 50% 20%, rgba(64, 158, 255, 0.22), transparent 60%);
  pointer-events: none;
}

.login-center {
  position: relative;
  width: min(440px, calc(100vw - 32px));
}

.login-card {
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(10px);
  box-shadow: 0 30px 70px rgba(2, 8, 23, 0.5);
}

.brand {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 4px 0 10px;
}

.brand-mark {
  width: 44px;
  height: 44px;
  position: relative;
}

.mark-core {
  position: absolute;
  inset: 10px;
  border-radius: 14px;
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 10px 24px rgba(64, 158, 255, 0.35);
}

.mark-ring {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  border: 2px solid rgba(64, 158, 255, 0.35);
  box-shadow: inset 0 0 0 3px rgba(103, 194, 58, 0.12);
}

.brand-title {
  font-weight: 900;
  letter-spacing: 0.5px;
  color: #0f172a;
  font-size: 18px;
  line-height: 1.2;
}

.brand-subtitle {
  margin-top: 2px;
  font-size: 12px;
  color: #64748b;
}

.form {
  margin-top: 8px;
}

.login-btn {
  width: 100%;
  height: 42px;
  border-radius: 12px;
  margin-top: 6px;
  font-weight: 700;
}

.tips {
  margin-top: 12px;
  font-size: 12px;
  color: #64748b;
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: center;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #409eff;
  box-shadow: 0 0 0 6px rgba(64, 158, 255, 0.14);
}
</style>
