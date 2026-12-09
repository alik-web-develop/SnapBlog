import { useEffect, useState } from 'react'
import { ArrowLeft, Link as LinkIcon, Pencil, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PostCard from '../../components/PostCard/PostCard.jsx'
import { usePosts } from '../../context/usePosts.js'
import { useAuth } from '../../context/useAuth.js'
import { getImageBlob, createImageObjectUrl, revokeImageObjectUrl } from '../../services/imageStorage.js'
import './PostDetails.scss'

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

function handleImageError(event) {
  event.currentTarget.src = '/covers/quiet-tools.svg'
  event.currentTarget.onerror = null
}

function PostDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { posts, localPosts, findPost, deletePost } = usePosts()
  const { user } = useAuth()
  const [shareStatus, setShareStatus] = useState('')

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [id])

  const post = findPost(id)
  const [coverUrl, setCoverUrl] = useState(
    post?.coverImage?.startsWith('idb://') ? '/covers/quiet-tools.svg' : (post?.coverImage || '')
  )

  useEffect(() => {
    let isMounted = true
    let objectUrl = ''

    const resolveCover = async () => {
      if (!post?.coverImage?.startsWith('idb://')) {
        setCoverUrl(post?.coverImage?.startsWith('idb://') ? '/covers/quiet-tools.svg' : (post?.coverImage || '/covers/quiet-tools.svg'))
        return
      }

      try {
        const blob = await getImageBlob(post.coverImage)
        if (!isMounted) return
        objectUrl = blob ? createImageObjectUrl(blob) : ''
        setCoverUrl(objectUrl || '/covers/quiet-tools.svg')
      } catch {
        setCoverUrl('/covers/quiet-tools.svg')
      }
    }

    resolveCover()

    return () => {
      isMounted = false
      if (objectUrl) revokeImageObjectUrl(objectUrl)
    }
  }, [post])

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

  if (!post) {
    return (
      <section className="post-not-found">
        <p className="post-not-found__label">Article unavailable</p>
        <h1>Story not found</h1>
        <p>The requested story does not exist or may have moved.</p>
        <Link className="post-not-found__back" to="/">
          <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
          Back to stories
        </Link>
      </section>
    )
  }

  const sameCategory = posts.filter((item) =>
    item.id !== post.id && item.category === post.category
  )
  const otherCategory = posts.filter((item) =>
    item.id !== post.id && item.category !== post.category
  )
  const relatedPosts = [...sameCategory, ...otherCategory].slice(0, 3)
  const authorInitials = post.author.name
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
            <span>{post.author.name}</span>
          </div>
          <span>{formatDate(post.createdAt)}</span>
          <span>{post.readingTime}</span>
          {user && localPosts.some((item) => item.id === post.id && item.ownerId === user.id) && (
            <div className="post-details__local-actions">
              <Link to={`/post/${post.id}/edit`}>
                <Pencil size={16} strokeWidth={1.8} aria-hidden="true" />
                Edit story
              </Link>
              <button
                type="button"
                onClick={async () => {
                  if (!window.confirm('Delete this local story?')) return
                  const deleted = await deletePost(post.id)
                  if (deleted) navigate('/')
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

      <div className="post-details__cover">
        <img
          src={coverUrl || post.coverImage}
          alt={`Editorial cover illustration for ${post.title}`}
          width="1200"
          height="675"
          onError={handleImageError}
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
