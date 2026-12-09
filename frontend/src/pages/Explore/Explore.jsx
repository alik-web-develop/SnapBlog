import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import CategoryFilter from '../../components/CategoryFilter/CategoryFilter.jsx'
import PostCard from '../../components/PostCard/PostCard.jsx'
import { usePosts } from '../../context/usePosts.js'
import './Explore.scss'

function Explore() {
  const { fetchPosts } = usePosts()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('search') || '')
  const [category, setCategory] = useState('All')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState({ posts: [], pagination: { page: 1, totalPages: 0 } })
  const [loadedKey, setLoadedKey] = useState('')
  const [error, setError] = useState('')

  const urlSearch = searchParams.get('search') || ''
  const lastUrlSearchRef = useRef(urlSearch)
  useEffect(() => {
    if (urlSearch === lastUrlSearchRef.current) return undefined
    lastUrlSearchRef.current = urlSearch

    const timeoutId = window.setTimeout(() => {
      setSearch(urlSearch)
      setDebouncedSearch(urlSearch)
      setPage(1)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [urlSearch])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const normalizedSearch = search.trim()
      setDebouncedSearch(normalizedSearch)
      setPage(1)
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        if (normalizedSearch) next.set('search', normalizedSearch)
        else next.delete('search')
        return next
      }, { replace: true })
    }, 300)

    return () => window.clearTimeout(timeoutId)
  }, [search, setSearchParams])

  useEffect(() => {
    const controller = new AbortController()
    let isCurrent = true
    const requestKey = `${page}:${category}:${debouncedSearch}`

    fetchPosts({
      page,
      limit: 9,
      ...(category !== 'All' ? { category } : {}),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
    }, { signal: controller.signal })
      .then((response) => {
        if (isCurrent) {
          setResult(response)
          setError('')
          setLoadedKey(requestKey)
        }
      })
      .catch((requestError) => {
        if (isCurrent && requestError.code !== 'ERR_CANCELED') {
          setError('Stories could not be loaded. Check that the backend is running.')
          setLoadedKey(requestKey)
        }
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [category, debouncedSearch, fetchPosts, page])

  const isLoading = loadedKey !== `${page}:${category}:${debouncedSearch}`

  const selectCategory = (nextCategory) => {
    setCategory(nextCategory)
    setPage(1)
  }

  return (
    <main className="explore-page">
      <header className="explore-page__header">
        <h1>Explore stories</h1>
        <p>Find ideas and perspectives from across the SnapBlog community.</p>
      </header>

      <div className="explore-page__controls">
        <label className="explore-page__search-label" htmlFor="explore-search">Search stories</label>
        <input
          id="explore-search"
          className="explore-page__search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by title or excerpt"
        />
        <CategoryFilter selectedCategory={category} onCategoryChange={selectCategory} />
      </div>

      {isLoading ? (
        <div className="explore-page__state" role="status">Loading stories...</div>
      ) : error ? (
        <div className="explore-page__state" role="alert">
          <h2>Stories are temporarily unavailable</h2>
          <p>{error}</p>
        </div>
      ) : result.posts.length ? (
        <div className="explore-page__grid">
          {result.posts.map((post) => <PostCard key={post.id} post={post} />)}
        </div>
      ) : (
        <div className="explore-page__state">
          <h2>No stories found</h2>
          <p>Try a different search or category.</p>
        </div>
      )}

      {!isLoading && !error && result.pagination.totalPages > 1 && (
        <nav className="explore-page__pagination" aria-label="Story pages">
          <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
            Previous
          </button>
          <span>Page {page} of {result.pagination.totalPages}</span>
          <button type="button" disabled={page >= result.pagination.totalPages} onClick={() => setPage((current) => current + 1)}>
            Next
          </button>
        </nav>
      )}
    </main>
  )
}

export default Explore
