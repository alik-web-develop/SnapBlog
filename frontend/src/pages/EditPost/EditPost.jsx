import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import StoryEditor from '../../components/StoryEditor/StoryEditor.jsx'
import { usePosts } from '../../context/usePosts.js'
import { useAuth } from '../../context/useAuth.js'

function EditPost() {
  const { id } = useParams()
  const { findPost, localPosts } = usePosts()
  const { user } = useAuth()
  const post = findPost(id)
  const isLocalPost = Boolean(user) && localPosts.some((item) => item.id === post?.id && item.ownerId === user.id)

  if (!post || !isLocalPost) {
    return (
      <section className="post-not-found">
        <p className="post-not-found__label">Editing unavailable</p>
        <h1>Story cannot be edited</h1>
        <p>Only locally created stories can be edited.</p>
        <Link className="post-not-found__back" to={post ? `/post/${post.id}` : '/'}>
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          Back to story
        </Link>
      </section>
    )
  }

  return <StoryEditor mode="edit" post={post} />
}

export default EditPost
