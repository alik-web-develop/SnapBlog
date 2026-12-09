import { useEffect, useState } from 'react'
import { ArrowRight, PenLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import FeaturedPost from '../../components/FeaturedPost/FeaturedPost.jsx'
import PostCard from '../../components/PostCard/PostCard.jsx'
import { usePosts } from '../../context/usePosts.js'
import './Home.scss'

function Home() {
  const { fetchFeaturedPosts, fetchPosts } = usePosts()
  const [featuredPosts, setFeaturedPosts] = useState([])
  const [latestPosts, setLatestPosts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      fetchFeaturedPosts({ signal: controller.signal }),
      fetchPosts({ page: 1, limit: 50 }, { signal: controller.signal }),
    ])
      .then(([featured, latest]) => {
        setFeaturedPosts(featured)
        const featuredIds = new Set(featured.map((post) => post.id))
        const nonFeatured = latest.posts.filter((post) => !featuredIds.has(post.id))
        setLatestPosts((nonFeatured.length >= 6 ? nonFeatured : latest.posts).slice(0, 6))
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Stories could not be loaded. Check that the backend is running.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false)
      })

    return () => controller.abort()
  }, [fetchFeaturedPosts, fetchPosts])

  return (
    <>
      <section className="home">
        <p className="home__label">A space for stories</p>
        <h1>Stories worth sharing.</h1>
        <p className="home__description">
          Discover ideas, perspectives, and stories from curious minds around the world.
        </p>
        <div className="home__actions">
          <Link className="home__primary-link" to="/explore">
            <span>Explore stories</span>
            <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
          </Link>
          <Link className="home__secondary-link" to="/create">
            <PenLine size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Start writing</span>
          </Link>
        </div>
      </section>

      {featuredPosts.map((post) => <FeaturedPost key={post.id} post={post} />)}

      <section className="latest-stories" aria-labelledby="latest-stories-heading">
        <div className="latest-stories__header">
          <h2 id="latest-stories-heading">
            {featuredPosts.length ? 'Latest stories' : 'Latest stories from SnapBlog'}
          </h2>
        </div>

        {isLoading ? (
          <div className="latest-stories__empty" role="status">Loading stories...</div>
        ) : error ? (
          <div className="latest-stories__empty" role="alert">{error}</div>
        ) : latestPosts.length ? (
          <div className="latest-stories__grid">
            {latestPosts.map((post) => <PostCard key={post.id} post={post} />)}
          </div>
        ) : (
          <div className="latest-stories__empty">
            <h3>No published stories yet</h3>
            <p>Check back soon for new perspectives.</p>
          </div>
        )}
      </section>
    </>
  )
}

export default Home
