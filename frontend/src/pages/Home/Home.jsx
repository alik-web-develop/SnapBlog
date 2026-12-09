import { useState } from 'react'
import { ArrowRight, PenLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import FeaturedPost from '../../components/FeaturedPost/FeaturedPost.jsx'
import PostCard from '../../components/PostCard/PostCard.jsx'
import CategoryFilter from '../../components/CategoryFilter/CategoryFilter.jsx'
import { usePosts } from '../../context/usePosts.js'
import './Home.scss'

function Home() {
  const [selectedCategory, setSelectedCategory] = useState('All')
  const { posts } = usePosts()
  const featuredPost = posts.find((post) => post.featured)
  const latestPosts = posts.filter((post) => !post.featured)
  const filteredPosts = selectedCategory === 'All'
    ? latestPosts
    : latestPosts.filter((post) => post.category === selectedCategory)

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

      {featuredPost && <FeaturedPost post={featuredPost} />}

      <section className="latest-stories" aria-labelledby="latest-stories-heading">
        <div className="latest-stories__header">
          <h2 id="latest-stories-heading">Latest stories</h2>
          <CategoryFilter
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
          />
        </div>

        {filteredPosts.length > 0 ? (
          <div className="latest-stories__grid">
            {filteredPosts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <div className="latest-stories__empty">
            <h3>No stories in this category yet</h3>
            <p>Choose another category to keep exploring.</p>
          </div>
        )}
      </section>
    </>
  )
}

export default Home
