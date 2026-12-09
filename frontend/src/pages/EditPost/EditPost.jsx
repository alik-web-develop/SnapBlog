import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import StoryEditor from '../../components/StoryEditor/StoryEditor.jsx'
import { usePosts } from '../../context/usePosts.js'

function EditPost() {
  const { id } = useParams()
  const { fetchPost } = usePosts()
  const [result, setResult] = useState({ id: null, post: null, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    let isCurrent = true

    fetchPost(id, { signal: controller.signal })
      .then((post) => {
        if (isCurrent) setResult({ id, post, error: '' })
      })
      .catch((error) => {
        if (isCurrent && error.code !== 'ERR_CANCELED') {
          setResult({ id, post: null, error: error.response?.status === 404 ? 'not-found' : 'load-error' })
        }
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [fetchPost, id])

  const post = result.id === id ? result.post : null
  if (result.id !== id) return <div className="post-not-found" role="status">Loading story...</div>

  if (!post) {
    return (
      <section className="post-not-found">
        <p className="post-not-found__label">Editing unavailable</p>
        <h1>{result.error === 'not-found' ? 'Story cannot be edited' : 'Story unavailable'}</h1>
        <p>{result.error === 'not-found' ? 'The story does not exist or is not accessible to this account.' : 'The story could not be loaded. Check your connection.'}</p>
        <Link className="post-not-found__back" to="/">
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          Back to stories
        </Link>
      </section>
    )
  }

  return <StoryEditor mode="edit" post={post} />
}

export default EditPost
