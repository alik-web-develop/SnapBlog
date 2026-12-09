import {
  createPost,
  deletePost,
  fetchFeaturedPosts,
  fetchMyPosts,
  fetchPost,
  fetchPosts,
  updatePost,
} from '../services/postsApi.js'
import { PostsContext } from './postsContext.js'

export function PostsProvider({ children }) {
  const value = {
    fetchPosts,
    fetchFeaturedPosts,
    fetchMyPosts,
    fetchPost,
    createPost,
    updatePost,
    deletePost,
  }

  return <PostsContext.Provider value={value}>{children}</PostsContext.Provider>
}
