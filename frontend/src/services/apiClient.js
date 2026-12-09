import axios from 'axios'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const method = config.method?.toLowerCase()

  if (['post', 'patch', 'put', 'delete'].includes(method)) {
    config.headers.set('X-SnapBlog-Request', '1')
    config.headers.set('Content-Type', 'application/json')
  }

  return config
})

export default apiClient
