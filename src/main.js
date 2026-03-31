import { createApp } from 'vue'
import App from './App.vue'

// 引入 Element Plus 和它的样式
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'

import router from './router'

const app = createApp(App)

// 挂载插件
app.use(ElementPlus)
app.use(router)

app.mount('#app')