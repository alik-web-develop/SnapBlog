import { useEffect, useState } from 'react'
import { ArrowLeft, Link as LinkIcon, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PostCard from '../../components/PostCard/PostCard.jsx'
import { usePosts } from '../../context/usePosts.js'
import { useAuth } from '../../context/useAuth.js'
import './PostDetails.scss'

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

function PostDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { fetchPost, fetchPosts, deletePost } = usePosts()
  const { user } = useAuth()
  const [shareStatus, setShareStatus] = useState('')
  const [articleResult, setArticleResult] = useState({ id: null, post: null, error: '' })
  const [relatedPosts, setRelatedPosts] = useState([])
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [id])

  const post = articleResult.id === id ? articleResult.post : null
  const isLoading = articleResult.id !== id

  useEffect(() => {
    const controller = new AbortController()
    let isCurrent = true

    fetchPost(id, { signal: controller.signal })
      .then(async (article) => {
        if (!isCurrent) return
        setArticleResult({ id, post: article, error: '' })
        setRelatedPosts([])

        try {
          const [sameCategory, latest] = await Promise.all([
            fetchPosts({ page: 1, limit: 3, category: article.category }, { signal: controller.signal }),
            fetchPosts({ page: 1, limit: 6 }, { signal: controller.signal }),
          ])
          if (!isCurrent) return
          const candidates = [...sameCategory.posts, ...latest.posts]
          const unique = candidates.filter((candidate, index) =>
            candidate.id !== article.id && candidates.findIndex((item) => item.id === candidate.id) === index
          )
          setRelatedPosts(unique.slice(0, 3))
        } catch {
          if (isCurrent) setRelatedPosts([])
        }
      })
      .catch((requestError) => {
        if (isCurrent && requestError.code !== 'ERR_CANCELED') {
          setArticleResult({
            id,
            post: null,
            error: requestError.response?.status === 404
              ? 'not-found'
              : 'Article could not be loaded. Check that the backend is running.',
          })
        }
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [fetchPost, fetchPosts, id])

  const copyArticleLink = async () => {
    const articleUrl = window.location.href

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(articleUrl)
      setShareStatus('Link copied')
    } catch {
      setShareStatus('Unable to copy link')
    }

    window.setTimeout(() => setShareStatus(''), 2400)
  }

  if (isLoading) {
    return <div className="post-not-found" role="status">Loading story...</div>
  }

  if (!post) {
    return (
      <section className="post-not-found">
        <p className="post-not-found__label">Article unavailable</p>
        <h1>{articleResult.error === 'not-found' ? 'Story not found' : 'Story unavailable'}</h1>
        <p>{articleResult.error === 'not-found' ? 'The requested story does not exist or may have moved.' : articleResult.error}</p>
        <Link className="post-not-found__back" to="/">
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          Back to stories
        </Link>
      </section>
    )
  }

  const authorInitials = post.author.displayName
    .split(' ')
    .map((name) => name[0])
    .join('')
    .slice(0, 2)
  const paragraphs = typeof post.content === 'string'
    ? post.content.split(/\n\s*\n/).filter(Boolean)
    : post.content

  return (
    <article className="post-details">
      <header className="post-details__header">
        <Link className="post-details__back" to="/">
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          Back to stories
        </Link>

        <p className="post-details__category">{post.category}</p>
        <h1>{post.title}</h1>
        <p className="post-details__excerpt">{post.excerpt}</p>

        <div className="post-details__byline">
          <div className="post-details__author">
            <span className="post-details__avatar" aria-hidden="true">
              {authorInitials}
            </span>
            <span>{post.author.displayName}</span>
          </div>
          <span>{formatDate(post.createdAt)}</span>
          <span>{post.readingTime}</span>
          {user && post.author.id === user.id && (
            <div className="post-details__local-actions">
              <Link to={`/post/${post.id}/edit`}>
                <Pencil size={16} strokeWidth={1.8} aria-hidden="true" />
                Edit story
              </Link>
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm('Delete this story?')) return
                  try {
                    await deletePost(post.id)
                    navigate('/')
                  } catch {
                    setActionError('The story could not be deleted. Please try again.')
                  }
                }}
              >
                <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
                Delete story
              </button>
            </div>
          )}
          <button
            className="post-details__share"
            type="button"
            onClick={copyArticleLink}
            aria-label="Copy article link"
          >
            <LinkIcon size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>{shareStatus || 'Copy link'}</span>
          </button>
        </div>
      </header>

      {actionError && <p className="post-not-found__label" role="alert">{actionError}</p>}

      <div className="post-details__cover">
        <img
          src={post.coverImage}
          alt={`Editorial cover illustration for ${post.title}`}
          width="1200"
          height="675"
          onError={(event) => { event.currentTarget.src = '/covers/quiet-tools.svg' }}
        />
      </div>

      <div className="post-details__body">
        {paragraphs.map((paragraph, index) => (
          <p key={`${post.id}-paragraph-${index}`}>{paragraph}</p>
        ))}
      </div>

      <section className="post-details__related" aria-labelledby="related-heading">
        <div className="post-details__related-header">
          <p>Keep reading</p>
          <h2 id="related-heading">More stories to explore</h2>
        </div>
        <div className="post-details__related-grid">
          {relatedPosts.map((relatedPost) => (
            <PostCard key={relatedPost.id} post={relatedPost} />
          ))}
        </div>
      </section>
    </article>
  )
}

export default PostDetails
