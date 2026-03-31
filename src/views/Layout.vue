<template>
  <el-container class="layout">
    <el-aside class="aside" width="260px">
      <div class="aside-brand" @click="go('/ai-triage')">
        <div class="brand-logo">
          <div class="logo-core" />
          <div class="logo-ring" />
        </div>
        <div class="brand-meta">
          <div class="brand-name">家庭医生在线</div>
          <div class="brand-desc">Medical Tech Console</div>
        </div>
      </div>

      <el-menu class="menu" router :default-active="activePath">
        <el-menu-item index="/ehr">
          <span class="menu-icon menu-icon-blue" />
          <span>健康档案</span>
        </el-menu-item>
        <el-menu-item index="/appointment">
          <span class="menu-icon menu-icon-green" />
          <span>排班挂号</span>
        </el-menu-item>
        <el-menu-item index="/ai-triage">
          <span class="menu-icon menu-icon-gradient" />
          <span>智能分诊</span>
        </el-menu-item>
        <el-menu-item index="/chat">
          <span class="menu-icon menu-icon-ghost" />
          <span>在线问诊</span>
        </el-menu-item>
      </el-menu>

      <div class="aside-foot">
        <div class="status-chip">
          <span class="pulse" />
          系统状态：运行中
        </div>
      </div>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="header-left">
          <div class="page-title">{{ pageTitle }}</div>
          <div class="page-subtitle">社区家庭医生在线服务系统</div>
        </div>

        <div class="header-right">
          <el-dropdown trigger="click" @command="onCommand">
            <div class="user-chip">
              <span class="avatar-dot" />
              <span class="user-text">管理员</span>
              <span class="chev">▾</span>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const activePath = computed(() => route.path)

const pageTitle = computed(() => {
  if (route.path.startsWith('/ehr')) return '健康档案'
  if (route.path.startsWith('/appointment')) return '排班挂号'
  if (route.path.startsWith('/ai-triage')) return '智能分诊台'
  if (route.path.startsWith('/chat')) return '在线问诊'
  return '主控台'
})

const go = (path) => router.push(path)

const onCommand = (cmd) => {
  if (cmd === 'logout') {
    localStorage.clear()
    router.replace('/login')
  }
}
</script>

<style scoped>
.layout {
  min-height: 100vh;
  background: #f5f7fa;
}

.aside {
  background: linear-gradient(180deg, #071a3a 0%, #06132b 55%, #050f22 100%);
  border-right: 1px solid rgba(255, 255, 255, 0.06);
  display: flex;
  flex-direction: column;
}

.aside-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 16px 14px;
  cursor: pointer;
  user-select: none;
}

.brand-logo {
  width: 42px;
  height: 42px;
  position: relative;
}

.logo-core {
  position: absolute;
  inset: 10px;
  border-radius: 14px;
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 14px 30px rgba(64, 158, 255, 0.25);
}

.logo-ring {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  border: 2px solid rgba(64, 158, 255, 0.25);
  box-shadow: inset 0 0 0 3px rgba(103, 194, 58, 0.09);
}

.brand-name {
  color: #e5f1ff;
  font-weight: 900;
  letter-spacing: 0.5px;
  font-size: 14px;
  line-height: 1.1;
}

.brand-desc {
  margin-top: 4px;
  color: rgba(229, 241, 255, 0.6);
  font-size: 12px;
}

.menu {
  border-right: none;
  background: transparent;
  padding: 8px 10px;
}

.menu :deep(.el-menu-item) {
  height: 46px;
  border-radius: 12px;
  margin: 6px 0;
  color: rgba(229, 241, 255, 0.78);
}

.menu :deep(.el-menu-item:hover) {
  background: rgba(64, 158, 255, 0.12);
  color: #e5f1ff;
}

.menu :deep(.el-menu-item.is-active) {
  background: linear-gradient(90deg, rgba(64, 158, 255, 0.22), rgba(103, 194, 58, 0.12));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(64, 158, 255, 0.22);
}

.menu-icon {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  margin-right: 10px;
  display: inline-block;
  box-shadow: 0 0 0 6px rgba(255, 255, 255, 0.04);
}

.menu-icon-blue {
  background: #409eff;
}
.menu-icon-green {
  background: #67c23a;
}
.menu-icon-gradient {
  background: linear-gradient(135deg, #409eff, #67c23a);
}
.menu-icon-ghost {
  background: rgba(229, 241, 255, 0.55);
}

.aside-foot {
  margin-top: auto;
  padding: 12px 16px 16px;
}

.status-chip {
  height: 36px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 0 12px;
  color: rgba(229, 241, 255, 0.76);
  font-size: 12px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.06);
}

.pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #67c23a;
  box-shadow: 0 0 0 0 rgba(103, 194, 58, 0.35);
  animation: pulse 1.6s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(103, 194, 58, 0.35);
  }
  70% {
    box-shadow: 0 0 0 12px rgba(103, 194, 58, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(103, 194, 58, 0);
  }
}

.header {
  background: #ffffff;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 18px;
}

.page-title {
  font-weight: 900;
  color: #0f172a;
  font-size: 16px;
  line-height: 1.2;
}

.page-subtitle {
  margin-top: 2px;
  color: #64748b;
  font-size: 12px;
}

.user-chip {
  height: 38px;
  border-radius: 12px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  background: rgba(64, 158, 255, 0.08);
  border: 1px solid rgba(64, 158, 255, 0.18);
  color: #0f172a;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}

.user-chip:hover {
  transform: translateY(-1px);
  box-shadow: 0 10px 20px rgba(64, 158, 255, 0.14);
}

.avatar-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: linear-gradient(135deg, #409eff, #67c23a);
  box-shadow: 0 0 0 6px rgba(64, 158, 255, 0.12);
}

.user-text {
  font-weight: 700;
  font-size: 13px;
}

.chev {
  opacity: 0.65;
  font-size: 12px;
}

.main {
  background: #f5f7fa;
  padding: 18px;
}
</style>
