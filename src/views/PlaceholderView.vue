<template>
  <div class="placeholder">
    <el-empty :description="description" />
    <p v-if="hint" class="hint">{{ hint }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const description = computed(() => route.meta?.title || '页面建设中')
const hint = computed(() => route.meta?.hint || '')
</script>

<style scoped>
.placeholder {
  min-height: 360px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.hint {
  margin-top: 8px;
  color: #64748b;
  font-size: 13px;
  text-align: center;
}
</style>
