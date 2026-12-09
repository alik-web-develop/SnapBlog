import apiClient from './apiClient.js'

const fallbackCovers = {
  Technology: '/covers/quiet-tools.svg',
  Design: '/covers/slower-reading.svg',
  Lifestyle: '/covers/first-light.svg',
  Culture: '/covers/small-galleries.svg',
  Productivity: '/covers/weekly-energy.svg',
}

function coverFromImageKey(imageKey, category) {
  if (typeof imageKey !== 'string' || !imageKey) {
    return fallbackCovers[category] || '/covers/quiet-tools.svg'
  }

  if (imageKey.startsWith('/covers/')) return imageKey
  if (/^https:\/\//i.test(imageKey)) return imageKey
  return fallbackCovers[category] || '/covers/quiet-tools.svg'
}

export function normalizePost(post) {
  const displayName = post.author?.displayName || post.author?.name || 'SnapBlog Author'

  return {
    ...post,
    imageKey: post.imageKey || null,
    coverImage: coverFromImageKey(post.imageKey, post.category),
    readingTime: typeof post.readingTime === 'number'
      ? `${post.readingTime} min read`
      : post.readingTime || '1 min read',
    featured: Boolean(post.featured),
    author: {
      ...post.author,
      name: displayName,
      displayName,
    },
  }
}

function normalizePage(data) {
  return {
    ...data,
    posts: (data.posts || []).map(normalizePost),
  }
}

export async function fetchPosts(parameters = {}, { signal } = {}) {
  const response = await apiClient.get('/posts', { params: parameters, signal })
  return normalizePage(response.data)
}

export async function fetchFeaturedPosts({ signal } = {}) {
  const response = await apiClient.get('/posts/featured', { signal })
  return (response.data.posts || []).map(normalizePost)
}

export async function fetchMyPosts(parameters = {}, { signal } = {}) {
  const response = await apiClient.get('/posts/mine', { params: parameters, signal })
  return normalizePage(response.data)
}

export async function fetchPost(id, { signal } = {}) {
  const response = await apiClient.get(`/posts/${encodeURIComponent(id)}`, { signal })
  return normalizePost(response.data.post)
}

export async function createPost(post) {
  const response = await apiClient.post('/posts', post)
  return normalizePost(response.data.post)
}

export async function updatePost(id, changes) {
  const response = await apiClient.patch(`/posts/${encodeURIComponent(id)}`, changes)
  return normalizePost(response.data.post)
}

export async function deletePost(id) {
  await apiClient.delete(`/posts/${encodeURIComponent(id)}`, { data: {} })
}
