import axios from 'axios'
import { ElMessage } from 'element-plus'

// 创建 axios 实例
const request = axios.create({
  baseURL: 'http://localhost:8080', // 你的后端接口地址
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
    return response.data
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
        msg = error.response.data || msg
      }
    }
    ElMessage.error(msg)
    return Promise.reject(error)
  }
)

export default request