import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { createImageObjectUrl, getImageBlob, revokeImageObjectUrl } from '../../services/imageStorage.js'
import './FeaturedPost.scss'

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(date))
}

function handleImageError(event) {
  event.currentTarget.src = '/covers/quiet-tools.svg'
  event.currentTarget.onerror = null
}

function FeaturedPost({ post }) {
  const [coverUrl, setCoverUrl] = useState(
    post.coverImage?.startsWith('idb://') ? '/covers/quiet-tools.svg' : post.coverImage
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
  }, [post.coverImage])

  return (
    <article className="featured-post">
      <Link className="featured-post__image-link" to={`/post/${post.id}`}>
        <img
          className="featured-post__image"
          src={coverUrl}
          alt={`Editorial cover illustration for ${post.title}`}
          width="1200"
          height="675"
          onError={handleImageError}
        />
      </Link>

      <div className="featured-post__content">
        <div className="featured-post__labels">
          <span>{post.category}</span>
          <span>Featured story</span>
        </div>
        <Link className="featured-post__title-link" to={`/post/${post.id}`}>
          <h2>{post.title}</h2>
        </Link>
        <p className="featured-post__excerpt">{post.excerpt}</p>
        <div className="featured-post__meta">
          <div className="featured-post__author" aria-label={`By ${post.author.name}`}>
            <span className="featured-post__avatar" aria-hidden="true">
              {post.author.name.split(' ').map((name) => name[0]).join('').slice(0, 2)}
            </span>
            <span>{post.author.name}</span>
          </div>
          <span>{formatDate(post.createdAt)}</span>
          <span>{post.readingTime}</span>
        </div>
        <Link className="featured-post__read-link" to={`/post/${post.id}`}>
          Read story
          <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}

export default FeaturedPost
