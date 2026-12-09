import { useState } from 'react'
import { Pencil, PenLine, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import { usePosts } from '../../context/usePosts.js'
import { clearCreationDraft, loadCreationDraft } from '../../services/postStorage.js'
import './Profile.scss'

function Profile() {
  const { user, updateProfile } = useAuth()
  const { localPosts, deletePost } = usePosts()
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState(() => loadCreationDraft())
  const [form, setForm] = useState({
    displayName: user.displayName,
    username: user.username,
    bio: user.bio,
  })
  const [errors, setErrors] = useState({})

  const ownedPosts = localPosts.filter((post) => post.ownerId === user.id)
  const initials = user.displayName.split(' ').map((part) => part[0]).join('').slice(0, 2)

  const saveProfile = (event) => {
    event.preventDefault()
    const nextErrors = {}

    const displayName = form.displayName.trim()
    const username = form.username.trim()

    if (displayName.length < 2 || displayName.length > 50) nextErrors.displayName = 'Use 2–50 characters.'
    if (!/^[-A-Za-z0-9_]{3,24}$/.test(username)) nextErrors.username = 'Use 3–24 letters, numbers, underscores or hyphens.'
    if (form.bio.trim().length > 200) nextErrors.bio = 'Bio must contain 200 characters or fewer.'

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    updateProfile(form)
    setIsEditing(false)
  }

  const discardDraft = () => {
    if (!window.confirm('Discard the saved draft?')) return
    clearCreationDraft()
    setDraft(null)
  }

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
        <span><strong>{ownedPosts.length}</strong>Published stories</span>
        <span><strong>{draft ? 1 : 0}</strong>Saved drafts</span>
      </div>

      <section className="profile-section" aria-labelledby="my-stories-heading">
        <h2 id="my-stories-heading">My stories</h2>
        {ownedPosts.length ? (
          <div className="profile-story-list">
            {ownedPosts.map((post) => (
              <article className="profile-story-row" key={post.id}>
                <img src={post.coverImage?.startsWith('idb://') ? '/covers/quiet-tools.svg' : post.coverImage} alt={`Cover for ${post.title}`} />
                <div>
                  <h3>{post.title}</h3>
                  <p>{post.category} · {new Date(post.createdAt).toLocaleDateString('en-US')} · {post.readingTime}</p>
                </div>
                <div className="profile-section__actions">
                  <Link className="profile-button" to={`/post/${post.id}/edit`}>Edit</Link>
                  <button className="profile-button" type="button" onClick={async () => {
                    if (!window.confirm('Delete this local story?')) return
                    await deletePost(post.id)
                  }}><Trash2 size={15} />Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="profile-empty">No stories yet.</p>
        )}
        {!ownedPosts.length && <Link className="profile-button" to="/create">Write your first story</Link>}
      </section>

      <section className="profile-section" aria-labelledby="draft-heading">
        <h2 id="draft-heading">Drafts</h2>
        {draft ? (
          <div className="profile-draft">
            <h3>{draft.title?.trim() || 'Untitled story'}</h3>
            <div className="profile-section__actions">
              <Link className="profile-button" to="/create">Continue writing</Link>
              <button className="profile-button" type="button" onClick={discardDraft}>Discard draft</button>
            </div>
          </div>
        ) : <p className="profile-empty">No saved draft.</p>}
      </section>

      {isEditing && (
        <div className="profile-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsEditing(false)
        }}>
          <section className="profile-modal" role="dialog" aria-modal="true" aria-labelledby="edit-profile-heading">
            <h2 id="edit-profile-heading">Edit profile</h2>
            <form onSubmit={saveProfile} noValidate>
              <label>Display name
                <input value={form.displayName} onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))} />
                {errors.displayName && <span className="profile-modal__error">{errors.displayName}</span>}
              </label>
              <label>Username
                <input value={form.username} onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))} />
                {errors.username && <span className="profile-modal__error">{errors.username}</span>}
              </label>
              <label>Bio
                <textarea rows="4" value={form.bio} onChange={(event) => setForm((current) => ({ ...current, bio: event.target.value }))} />
                {errors.bio && <span className="profile-modal__error">{errors.bio}</span>}
              </label>
              <div className="profile-section__actions">
                <button className="profile-button" type="button" onClick={() => setIsEditing(false)}>Cancel</button>
                <button className="profile-button" type="submit">Save</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default Profile
