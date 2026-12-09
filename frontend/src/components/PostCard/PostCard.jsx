import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createImageObjectUrl, getImageBlob, revokeImageObjectUrl } from '../../services/imageStorage.js'
import './PostCard.scss'

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(date))
}

function handleImageError(event) {
  event.currentTarget.src = '/covers/slower-reading.svg'
  event.currentTarget.onerror = null
}

function PostCard({ post }) {
  const [coverUrl, setCoverUrl] = useState(
    post.coverImage?.startsWith('idb://') ? '/covers/slower-reading.svg' : post.coverImage
  )

  useEffect(() => {
    let isMounted = true
    let objectUrl = ''

    const resolveCover = async () => {
      if (!post.coverImage?.startsWith('idb://')) {
        setCoverUrl(post.coverImage)
        return
      }

      try {
        const blob = await getImageBlob(post.coverImage)
        if (!isMounted) return
        objectUrl = blob ? createImageObjectUrl(blob) : ''
        setCoverUrl(objectUrl || '/covers/slower-reading.svg')
      } catch {
        setCoverUrl('/covers/slower-reading.svg')
      }
    }

    resolveCover()

    return () => {
      isMounted = false
      if (objectUrl) revokeImageObjectUrl(objectUrl)
    }
  }, [post.coverImage])

  return (
    <article className="post-card">
      <Link className="post-card__image-link" to={`/post/${post.id}`}>
        <img
          className="post-card__image"
          src={coverUrl}
          alt={`Editorial cover illustration for ${post.title}`}
          width="800"
          height="450"
          loading="lazy"
          onError={handleImageError}
        />
      </Link>
      <div className="post-card__content">
        <span className="post-card__category">{post.category}</span>
        <Link className="post-card__title-link" to={`/post/${post.id}`}>
          <h3>{post.title}</h3>
        </Link>
        <p className="post-card__excerpt">{post.excerpt}</p>
        <div className="post-card__meta">
          <div className="post-card__author" aria-label={`By ${post.author.name}`}>
            <span className="post-card__avatar" aria-hidden="true">
              {post.author.name.split(' ').map((name) => name[0]).join('').slice(0, 2)}
            </span>
            <span>{post.author.name}</span>
          </div>
          <span>{formatDate(post.createdAt)}</span>
          <span>{post.readingTime}</span>
        </div>
      </div>
    </article>
  )
}

export default PostCard
