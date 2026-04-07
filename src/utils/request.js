import axios from 'axios'
import { ElMessage } from 'element-plus'

/**
 * 接口基地址：
 * - 开发 (npm run dev)：默认空字符串，请求走当前页面同源 + Vite proxy 转发到 localhost:8080，避免跨域。
 * - 生产：默认直连 http://localhost:8080；若前后端同域部署（Nginx 反代 /api），可在 .env.production 里设 VITE_API_BASE=
 */
const apiBase =
  typeof import.meta.env.VITE_API_BASE === 'string'
    ? import.meta.env.VITE_API_BASE
    : import.meta.env.DEV
      ? ''
      : 'http://localhost:8080'

// 创建 axios 实例
const request = axios.create({
  baseURL: apiBase,
  timeout: 10000 // 请求超时时间 (AI 接口可能比较慢，设为 10 秒)
})

// 请求拦截器：发出去之前执行
request.interceptors.request.use(
  config => {
    // 从浏览器的 LocalStorage 中取出 Token
    const token = localStorage.getItem('token')
    if (token) {
      // 就像我们在 Apifox 里做的那样，自动加上 Bearer
      config.headers['Authorization'] = 'Bearer ' + token
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// 响应拦截器：后端返回数据后执行
request.interceptors.response.use(
  response => {
    // 这里可以直接返回 response.data，剥离掉 axios 包裹的那层壳
    let data = response.data

    // 处理大整数精度丢失问题：将原始响应文本中的大整数 ID 保留为字符串
    if (response.config.responseType !== 'blob' && response.config.responseType !== 'arraybuffer') {
      try {
        const text = response.request.responseText
        if (text) {
          // 处理 JS 对超大整数（如 19 位 scheduleId）解析后精度丢失：
          // 将响应文本中所有形如 *Id / id 的大整数转换为字符串再 JSON.parse
          const fixedText = text.replace(/"([A-Za-z_]*Id|id)":\s*(\d{15,})/g, '"$1":"$2"')
          data = JSON.parse(fixedText)
        }
      } catch (e) {
        // 如果解析失败，就使用原来的 data
      }
    }

    return data
  },
  error => {
    // 如果后端报错，直接弹出红色错误提示！
    let msg = '网络请求异常'
    if (error.response) {
      if (error.response.status === 401) {
        msg = '登录已过期，请重新登录'
        // 可以在这里加上跳转到登录页的逻辑
      } else if (error.response.status === 403) {
        msg = '您没有权限执行此操作'
      } else {
        const d = error.response.data
        if (typeof d === 'string') msg = d
        else if (d && typeof d === 'object') {
          msg = d.message ?? d.msg ?? d.error ?? JSON.stringify(d)
        }
      }
    }
    ElMessage.error(msg)
    return Promise.reject(error)
  }
)

export default request
