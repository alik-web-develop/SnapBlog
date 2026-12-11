import axios from 'axios'

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()
const defaultApiUrl = import.meta.env.PROD ? '/api' : 'http://localhost:5000/api'
const baseURL = configuredApiUrl || defaultApiUrl
const localApiUrlPattern = /^https?:\/\/(localhost|127\.0\.0\.1)(?::|\/|$)/i

if (import.meta.env.PROD && localApiUrlPattern.test(baseURL)) {
  throw new Error('Production API configuration cannot point to localhost.')
}

const apiClient = axios.create({
  baseURL,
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
