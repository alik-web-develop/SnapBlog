import { useEffect, useState } from 'react'
import { Pencil, PenLine, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { usePosts } from '../../context/usePosts.js'
import './Profile.scss'

function Profile() {
  const { user, updateProfile } = useAuth()
  const { fetchMyPosts, deletePost } = usePosts()
  const [publishedResult, setPublishedResult] = useState({ posts: [], pagination: { total: 0, totalPages: 0 } })
  const [draftResult, setDraftResult] = useState({ posts: [], pagination: { total: 0, totalPages: 0 } })
  const [publishedPage, setPublishedPage] = useState(1)
  const [draftPage, setDraftPage] = useState(1)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [loadedKey, setLoadedKey] = useState('')
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState({
    displayName: user.displayName,
    username: user.username,
    bio: user.bio || '',
  })
  const [errors, setErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const requestKey = `${publishedPage}:${draftPage}:${refreshVersion}`

  useEffect(() => {
    let isCurrent = true
    const controller = new AbortController()

    Promise.all([
      fetchMyPosts({ page: publishedPage, limit: 10, status: 'published' }, { signal: controller.signal }),
      fetchMyPosts({ page: draftPage, limit: 10, status: 'draft' }, { signal: controller.signal }),
    ])
      .then(([published, drafts]) => {
        if (!isCurrent) return
        setPublishedResult(published)
        setDraftResult(drafts)
        setLoadError('')
        setLoadedKey(requestKey)
      })
      .catch((error) => {
        if (isCurrent && error.code !== 'ERR_CANCELED') {
          setLoadError('Your stories could not be loaded. Please try again.')
          setLoadedKey(requestKey)
        }
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [draftPage, fetchMyPosts, publishedPage, refreshVersion, requestKey])

  if (!user) return null

  const publishedPosts = publishedResult.posts
  const drafts = draftResult.posts
  const isLoading = loadedKey !== requestKey
  const initials = user.displayName.split(' ').map((part) => part[0]).join('').slice(0, 2)

  const saveProfile = async (event) => {
    event.preventDefault()
    const nextErrors = {}
    const displayName = form.displayName.trim()
    const username = form.username.trim()
    const bio = form.bio.trim()

    if (displayName.length < 2 || displayName.length > 50) nextErrors.displayName = 'Use 2–50 characters.'
    if (!/^[-A-Za-z0-9_]{3,24}$/.test(username)) nextErrors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
    if (bio.length > 200) nextErrors.bio = 'Bio must contain 200 characters or fewer.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setIsSaving(true)
    setActionError('')
    try {
      await updateProfile({ displayName, username, bio })
      setForm({ displayName, username, bio })
      setIsEditing(false)
    } catch (error) {
      const apiError = error.response?.data?.error
      setErrors(apiError?.fields || { form: apiError?.message || 'Profile could not be updated.' })
    } finally {
      setIsSaving(false)
    }
  }

  const removePost = async (post) => {
    if (!window.confirm(post.status === 'draft' ? 'Delete this draft?' : 'Delete this story?')) return

    try {
      await deletePost(post.id)
      if (post.status === 'published' && publishedPosts.length === 1 && publishedPage > 1) {
        setPublishedPage((current) => current - 1)
      } else if (post.status === 'draft' && drafts.length === 1 && draftPage > 1) {
        setDraftPage((current) => current - 1)
      } else {
        setRefreshVersion((current) => current + 1)
      }
    } catch {
      setActionError('The story could not be deleted. Please try again.')
    }
  }

  const renderStory = (post) => (
    <article className="profile-story-row" key={post.id}>
      <img src={post.coverImage} alt={`Cover for ${post.title || 'untitled story'}`} />
      <div>
        <h3>{post.title || 'Untitled story'}</h3>
        <p>{post.category} · {new Date(post.createdAt).toLocaleDateString('en-US')} · {post.readingTime}</p>
      </div>
      <div className="profile-section__actions">
        <Link className="profile-button" to={`/post/${post.id}/edit`}>Edit</Link>
        <button className="profile-button" type="button" onClick={() => removePost(post)}>
          <Trash2 size={15} />Delete
        </button>
      </div>
    </article>
  )

  return (
    <main className="profile-page">
      <section className="profile-header">
        <div className="profile-header__avatar" aria-label={`${user.displayName} avatar`}>{initials}</div>
        <div>
          <h1>{user.displayName}</h1>
          <p className="profile-header__username">@{user.username}</p>
          {user.bio && <p className="profile-header__bio">{user.bio}</p>}
        </div>
        <div className="profile-header__actions">
          <button className="profile-button" type="button" onClick={() => setIsEditing(true)}>
            <Pencil size={16} />Edit profile
          </button>
          <Link className="profile-button" to="/create"><PenLine size={16} />New story</Link>
        </div>
      </section>

      <div className="profile-stats">
        <span><strong>{publishedResult.pagination.total}</strong>Published stories</span>
        <span><strong>{draftResult.pagination.total}</strong>Saved drafts</span>
      </div>

      {actionError && <p className="profile-modal__error" role="alert">{actionError}</p>}

      <section className="profile-section" aria-labelledby="my-stories-heading">
        <h2 id="my-stories-heading">My stories</h2>
        {isLoading ? <p className="profile-empty" role="status">Loading your stories...</p> : loadError ? (
          <p className="profile-empty" role="alert">{loadError}</p>
        ) : publishedPosts.length ? (
          <div className="profile-story-list">{publishedPosts.map(renderStory)}</div>
        ) : (
          <>
            <p className="profile-empty">No published stories yet.</p>
            <Link className="profile-button" to="/create">Write your first story</Link>
          </>
        )}
        {!isLoading && !loadError && publishedResult.pagination.totalPages > 1 && (
          <div className="profile-section__actions" aria-label="Published story pages">
            <button className="profile-button" type="button" disabled={publishedPage <= 1} onClick={() => setPublishedPage((current) => current - 1)}>Previous</button>
            <span>Page {publishedPage} of {publishedResult.pagination.totalPages}</span>
            <button className="profile-button" type="button" disabled={publishedPage >= publishedResult.pagination.totalPages} onClick={() => setPublishedPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>

      <section className="profile-section" aria-labelledby="draft-heading">
        <h2 id="draft-heading">Drafts</h2>
        {isLoading ? <p className="profile-empty" role="status">Loading drafts...</p> : drafts.length ? (
          <div className="profile-story-list">{drafts.map(renderStory)}</div>
        ) : <p className="profile-empty">No saved drafts.</p>}
        {!isLoading && !loadError && draftResult.pagination.totalPages > 1 && (
          <div className="profile-section__actions" aria-label="Draft pages">
            <button className="profile-button" type="button" disabled={draftPage <= 1} onClick={() => setDraftPage((current) => current - 1)}>Previous</button>
            <span>Page {draftPage} of {draftResult.pagination.totalPages}</span>
            <button className="profile-button" type="button" disabled={draftPage >= draftResult.pagination.totalPages} onClick={() => setDraftPage((current) => current + 1)}>Next</button>
          </div>
        )}
      </section>

      {isEditing && (
        <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) setIsEditing(false)
        }}>
          <section className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-heading">
            <h2 id="edit-profile-heading">Edit profile</h2>
            <form onSubmit={saveProfile} noValidate>
              {errors.form && <p className="profile-modal__error" role="alert">{errors.form}</p>}
              <label>Display name
                <input value={form.displayName} onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))} />
                {errors.displayName && <span className="profile-modal__error">{errors.displayName}</span>}
              </label>
              <label>Username
                <input value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} />
                {errors.username && <span className="profile-modal__error">{errors.username}</span>}
              </label>
              <label>Bio
                <textarea rows="4" value={form.bio || ''} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} />
                {errors.bio && <span className="profile-modal__error">{errors.bio}</span>}
              </label>
              <div className="profile-section__actions">
                <button className="profile-button" type="button" onClick={() => setIsEditing(false)} disabled={isSaving}>Cancel</button>
                <button className="profile-button" type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default Profile
