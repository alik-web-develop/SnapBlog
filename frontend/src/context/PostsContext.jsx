import { useMemo, useState } from 'react'
import { mockPosts } from '../data/mockPosts.js'
import { calculateReadingTime, loadLocalPosts, saveLocalPosts } from '../services/postStorage.js'
import { deleteImage } from '../services/imageStorage.js'
import { useAuth } from './useAuth.js'
import { PostsContext } from './postsContext.js'

function isUnusedImage(imageId, posts, draft) {
  if (!imageId) return false

  const usedByPosts = posts.some((post) => post.coverImage === imageId)
  const usedByDraft = draft?.coverImage === imageId
  return !usedByPosts && !usedByDraft
}

export function PostsProvider({ children }) {
  const { user } = useAuth()
  const [localPosts, setLocalPosts] = useState(() => loadLocalPosts())

  const posts = useMemo(() => {
    const localIds = new Set(localPosts.map((post) => post.id))
    const originalPosts = mockPosts.filter((post) => !localIds.has(post.id))
    const sortedLocalPosts = [...localPosts].sort((first, second) =>
      new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime()
    )

    return [...sortedLocalPosts, ...originalPosts]
  }, [localPosts])

  const updateStoredPosts = (nextPosts) => {
    saveLocalPosts(nextPosts)
    setLocalPosts(nextPosts)
  }

  const createPost = (formValues) => {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    const post = {
      id,
      title: formValues.title.trim(),
      excerpt: formValues.excerpt.trim(),
      content: formValues.content.trim(),
      category: formValues.category,
      coverImage: formValues.coverImage || '/covers/quiet-tools.svg',
      author: {
        id: user?.id || 'demo-user',
        name: user?.displayName || 'Demo Author',
      },
      ownerId: user?.id || 'demo-user',
      createdAt: now,
      updatedAt: null,
      readingTime: calculateReadingTime(formValues.content),
      featured: false,
      isLocal: true,
    }

    updateStoredPosts([post, ...localPosts])
    return post
  }

  const updatePost = (id, formValues) => {
    const now = new Date().toISOString()
    const existingPost = localPosts.find((post) => post.id === id)

    if (!existingPost) return null

    const updatedPost = {
      ...existingPost,
      title: formValues.title.trim(),
      excerpt: formValues.excerpt.trim(),
      content: formValues.content.trim(),
      category: formValues.category,
      coverImage: formValues.coverImage || '/covers/quiet-tools.svg',
      updatedAt: now,
      readingTime: calculateReadingTime(formValues.content),
    }

    updateStoredPosts(localPosts.map((post) => post.id === id ? updatedPost : post))
    return updatedPost
  }

  const deletePost = async (id) => {
    const post = localPosts.find((item) => item.id === id)
    if (!post) return false

    const nextPosts = localPosts.filter((item) => item.id !== id)
    updateStoredPosts(nextPosts)

    if (post.coverImage?.startsWith('idb://')) {
      const imageId = post.coverImage
      let draft

      try {
        const rawDraft = window.localStorage.getItem('snapblog.creation-draft.v1')
        draft = rawDraft ? JSON.parse(rawDraft) : null
      } catch {
        draft = null
      }

      if (isUnusedImage(imageId, nextPosts, draft)) {
        await deleteImage(imageId)
      }
    }

    return true
  }

  const findPost = (id) => posts.find((post) => String(post.id) === String(id))

  return (
    <PostsContext.Provider
      value={{ posts, localPosts, createPost, updatePost, deletePost, findPost }}
    >
      {children}
    </PostsContext.Provider>
  )
}
