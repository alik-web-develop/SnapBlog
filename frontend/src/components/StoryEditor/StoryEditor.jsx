import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, Upload } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { usePosts } from '../../context/usePosts.js'
import { useAuth } from '../../context/useAuth.js'
import { calculateReadingTime, loadCreationDraft } from '../../services/postStorage.js'
import './StoryEditor.scss'

const categories = ['Technology', 'Design', 'Lifestyle', 'Culture', 'Productivity']
const emptyForm = { title: '', excerpt: '', category: '', content: '', imageKey: null }
const coversByCategory = {
  Technology: '/covers/quiet-tools.svg',
  Design: '/covers/slower-reading.svg',
  Lifestyle: '/covers/first-light.svg',
  Culture: '/covers/small-galleries.svg',
  Productivity: '/covers/weekly-energy.svg',
}

function getApiError(error) {
  return error.response?.data?.error
}

function StoryEditor({ mode = 'create', post = null }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { fetchMyPosts, fetchPost, createPost, updatePost, deletePost } = usePosts()
  const [form, setForm] = useState(() => post ? {
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    content: post.content,
    imageKey: post.imageKey || null,
  } : emptyForm)
  const [errors, setErrors] = useState({})
  const [draftStatus, setDraftStatus] = useState('')
  const [isPreview, setIsPreview] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isReady, setIsReady] = useState(mode !== 'create')
  const [savedDraft, setSavedDraft] = useState(post?.status === 'draft' ? post : null)
  const postIdRef = useRef(post?.id || null)
  const formRef = useRef(form)
  const savePromiseRef = useRef(null)
  const autosaveTimerRef = useRef(null)
  const saveVersionRef = useRef(0)
  const savedVersionRef = useRef(0)
  const [saveVersion, setSaveVersion] = useState(0)

  useEffect(() => {
    if (mode !== 'create') return undefined
    let isCurrent = true
    const controller = new AbortController()

    fetchMyPosts({ page: 1, limit: 50, status: 'draft' }, { signal: controller.signal })
      .then(async ({ posts }) => {
        if (!isCurrent) return
        if (posts.length === 0) {
          const legacyDraft = loadCreationDraft()
          if (legacyDraft) {
            const restoredForm = {
              title: typeof legacyDraft.title === 'string' ? legacyDraft.title : '',
              excerpt: typeof legacyDraft.excerpt === 'string' ? legacyDraft.excerpt : '',
              category: typeof legacyDraft.category === 'string' ? legacyDraft.category : '',
              content: typeof legacyDraft.content === 'string' ? legacyDraft.content : '',
              imageKey: null,
            }
            formRef.current = restoredForm
            setForm(restoredForm)
            saveVersionRef.current = 1
            setSaveVersion(1)
            setDraftStatus('A browser-saved draft was restored and will be copied to your account.')
          }
          return
        }
        const draft = await fetchPost(posts[0].id, { signal: controller.signal })
        if (!isCurrent) return

        postIdRef.current = draft.id
        setSavedDraft(draft)
        const restoredForm = {
          title: draft.title,
          excerpt: draft.excerpt,
          category: draft.category,
          content: draft.content,
          imageKey: draft.imageKey || null,
        }
        formRef.current = restoredForm
        setForm(restoredForm)
        setDraftStatus('Draft restored from your account.')
      })
      .catch((error) => {
        if (isCurrent && error.code !== 'ERR_CANCELED') {
          setDraftStatus('Saved drafts could not be loaded. You can still start a new story.')
        }
      })
      .finally(() => {
        if (isCurrent) setIsReady(true)
      })

    return () => {
      isCurrent = false
      controller.abort()
    }
  }, [fetchMyPosts, fetchPost, mode])

  const saveDraftValues = useCallback((values, version = saveVersionRef.current) => {
    if (!values.category) {
      setDraftStatus('Choose a category to save a draft.')
      return Promise.resolve(null)
    }

    if (savePromiseRef.current) return savePromiseRef.current
    setDraftStatus('Saving draft...')

    const savePromise = (async () => {
      try {
        const payload = { ...values, status: 'draft' }
        const draft = postIdRef.current
          ? await updatePost(postIdRef.current, payload)
          : await createPost(payload)

        postIdRef.current = draft.id
        setSavedDraft(draft)
        savedVersionRef.current = version
        setDraftStatus('Draft saved to your account.')
        return draft
      } catch (error) {
        const apiError = getApiError(error)
        setDraftStatus(apiError?.message || 'Draft could not be saved. Check your connection.')
        return null
      } finally {
        savePromiseRef.current = null
        if (savedVersionRef.current < saveVersionRef.current) {
          setSaveVersion((current) => current + 1)
        }
      }
    })()

    savePromiseRef.current = savePromise
    return savePromise
  }, [createPost, updatePost])

  useEffect(() => {
    if (!isReady || isSubmitting || mode !== 'create' || saveVersionRef.current === savedVersionRef.current) return undefined

    autosaveTimerRef.current = window.setTimeout(() => {
      saveDraftValues(formRef.current, saveVersionRef.current)
    }, 800)

    return () => window.clearTimeout(autosaveTimerRef.current)
  }, [form, isReady, isSubmitting, mode, saveDraftValues, saveVersion])

  const updateField = (event) => {
    const { name, value } = event.target
    const nextForm = { ...formRef.current, [name]: value }
    formRef.current = nextForm
    saveVersionRef.current += 1
    setForm(nextForm)
    setErrors((current) => ({ ...current, [name]: '' }))
    if (mode === 'create') setDraftStatus('Unsaved changes')
  }

  const validate = (status) => {
    const nextErrors = {}
    const title = form.title.trim()
    const excerpt = form.excerpt.trim()
    const content = form.content.trim()

    if (!form.category) nextErrors.category = 'Choose a category.'
    if (status === 'published') {
      if (title.length < 5 || title.length > 120) nextErrors.title = 'Published titles must contain 5–120 characters.'
      if (excerpt.length < 10 || excerpt.length > 250) nextErrors.excerpt = 'Published excerpts must contain 10–250 characters.'
      if (content.length < 50 || new TextEncoder().encode(content).length > 90000) {
        nextErrors.content = 'Published content must contain 50 characters and fit within 90 KB.'
      }
    } else {
      if (title.length > 120) nextErrors.title = 'Title must contain 120 characters or fewer.'
      if (excerpt.length > 250) nextErrors.excerpt = 'Excerpt must contain 250 characters or fewer.'
      if (new TextEncoder().encode(content).length > 90000) nextErrors.content = 'Content must fit within 90 KB.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const saveDraft = async () => {
    if (!validate('draft')) return
    window.clearTimeout(autosaveTimerRef.current)
    if (savePromiseRef.current) await savePromiseRef.current
    const draft = await saveDraftValues(formRef.current, saveVersionRef.current)
    if (draft) navigate(`/post/${draft.id}/edit`, { replace: true })
  }

  const discardDraft = async () => {
    if (!postIdRef.current || !window.confirm('Discard this saved draft?')) return

    try {
      window.clearTimeout(autosaveTimerRef.current)
      if (savePromiseRef.current) await savePromiseRef.current
      await deletePost(postIdRef.current)
      postIdRef.current = null
      setSavedDraft(null)
      formRef.current = emptyForm
      setForm(emptyForm)
      saveVersionRef.current = 0
      savedVersionRef.current = 0
      setDraftStatus('Draft discarded.')
      if (mode === 'edit') navigate('/profile')
    } catch {
      setDraftStatus('Draft could not be discarded. Please try again.')
    }
  }

  const publishStory = async (event) => {
    event?.preventDefault()
    if (isSubmitting || !validate('published')) return
    setIsSubmitting(true)

    try {
      window.clearTimeout(autosaveTimerRef.current)
      if (savePromiseRef.current) await savePromiseRef.current
      const payload = { ...form, status: 'published' }
      const publishedPost = postIdRef.current
        ? await updatePost(postIdRef.current, payload)
        : await createPost(payload)
      navigate(`/post/${publishedPost.id}`)
    } catch (error) {
      const apiError = getApiError(error)
      setErrors(apiError?.fields || { form: apiError?.message || 'The story could not be published.' })
      setIsSubmitting(false)
    }
  }

  const saveChanges = async (event) => {
    event.preventDefault()
    if (isSubmitting || !validate(post?.status === 'published' ? 'published' : 'draft')) return
    setIsSubmitting(true)

    try {
      const updatedPost = await updatePost(post.id, {
        ...form,
        status: post.status,
      })
      navigate(`/post/${updatedPost.id}`)
    } catch (error) {
      const apiError = getApiError(error)
      setErrors(apiError?.fields || { form: apiError?.message || 'The story could not be saved.' })
      setIsSubmitting(false)
    }
  }

  const wordCount = form.content.trim() ? form.content.trim().split(/\s+/).length : 0
  const coverImage = post?.coverImage || coversByCategory[form.category] || '/covers/quiet-tools.svg'

  if (!isReady) {
    return <div className="story-editor__loading" role="status">Loading your drafts...</div>
  }

  if (isPreview) {
    return (
      <article className="story-preview">
        <button className="story-preview__back" type="button" onClick={() => setIsPreview(false)}>
          <ArrowLeft size={18} aria-hidden="true" />
          Back to editor
        </button>
        <header>
          <p>{form.category || 'Uncategorized'}</p>
          <h1>{form.title || 'Untitled story'}</h1>
          <p className="story-preview__excerpt">{form.excerpt || 'Add an excerpt in the editor.'}</p>
          <div className="story-preview__meta">
            <span>{user?.displayName || 'SnapBlog Author'}</span>
            <span>{calculateReadingTime(form.content)}</span>
          </div>
        </header>
        <img className="story-preview__cover" src={coverImage} alt={`Cover illustration for ${form.title || 'your story'}`} />
        <div className="story-preview__body">
          {(form.content || 'Your article content will appear here.').split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => (
            <p key={`preview-paragraph-${index}`}>{paragraph}</p>
          ))}
        </div>
      </article>
    )
  }

  return (
    <section className="story-editor">
      <Link className="story-editor__back" to={mode === 'edit' && post ? `/post/${post.id}` : '/'}>
        <ArrowLeft size={18} strokeWidth={1.8} aria-hidden="true" />
        Back to stories
      </Link>

      <header className="story-editor__header">
        <p>{mode === 'edit' ? 'Edit your story' : 'Create a story'}</p>
        <h1>{mode === 'edit' ? 'Edit story' : 'Write a story'}</h1>
        <span>Shape an idea into a clear, thoughtful article.</span>
      </header>

      <form className="story-editor__form" onSubmit={mode === 'edit' ? saveChanges : publishStory} noValidate>
        {errors.form && <p className="story-editor__form-error" role="alert">{errors.form}</p>}

        <div className="story-editor__cover">
          <label>Cover image</label>
          <div className="story-editor__cover-preview">
            <img src={coverImage} alt={`Cover illustration for ${form.title || 'your story'}`} />
          </div>
          <p className="story-editor__field-status">Image uploads are not available yet. A local editorial cover will be used.</p>
        </div>

        <div className="story-editor__field">
          <label htmlFor="category">Category</label>
          <select id="category" name="category" value={form.category} onChange={updateField} aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'category-error' : undefined}>
            <option value="">Choose category</option>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          {errors.category && <p id="category-error" className="story-editor__error">{errors.category}</p>}
        </div>

        <div className="story-editor__field">
          <label htmlFor="title">Title</label>
          <input id="title" name="title" value={form.title} onChange={updateField} aria-invalid={Boolean(errors.title)} aria-describedby={errors.title ? 'title-error' : undefined} />
          {errors.title && <p id="title-error" className="story-editor__error">{errors.title}</p>}
        </div>

        <div className="story-editor__field">
          <label htmlFor="excerpt">Excerpt</label>
          <textarea id="excerpt" name="excerpt" rows="3" value={form.excerpt} onChange={updateField} aria-invalid={Boolean(errors.excerpt)} aria-describedby={errors.excerpt ? 'excerpt-error' : undefined} />
          {errors.excerpt && <p id="excerpt-error" className="story-editor__error">{errors.excerpt}</p>}
        </div>

        <div className="story-editor__field">
          <div className="story-editor__label-row">
            <label htmlFor="content">Article content</label>
            <span>{wordCount} words · {calculateReadingTime(form.content)}</span>
          </div>
          <textarea id="content" name="content" rows="14" value={form.content} onChange={updateField} aria-invalid={Boolean(errors.content)} aria-describedby={errors.content ? 'content-error' : undefined} />
          {errors.content && <p id="content-error" className="story-editor__error">{errors.content}</p>}
        </div>

        {mode === 'create' && <div className="story-editor__draft-status" role="status">{draftStatus}</div>}

        <div className="story-editor__actions">
          {mode === 'create' ? (
            <>
              <button type="button" className="story-editor__secondary" onClick={saveDraft} disabled={isSubmitting}>Save draft</button>
              {savedDraft && <button type="button" className="story-editor__secondary" onClick={discardDraft}>Discard draft</button>}
              <button type="button" className="story-editor__secondary" onClick={() => setIsPreview(true)}>
                <Eye size={17} aria-hidden="true" /> Preview
              </button>
              <button type="submit" className="story-editor__publish" disabled={isSubmitting}>
                <Upload size={17} aria-hidden="true" />
                {isSubmitting ? 'Publishing...' : 'Publish story'}
              </button>
            </>
          ) : (
            <>
              {post.status === 'draft' && <button type="button" className="story-editor__secondary" onClick={discardDraft}>Delete draft</button>}
              <button type="button" className="story-editor__secondary" onClick={() => setIsPreview(true)}>
                <Eye size={17} aria-hidden="true" /> Preview
              </button>
              {post.status === 'draft' && (
                <button type="button" className="story-editor__secondary" onClick={publishStory} disabled={isSubmitting}>Publish story</button>
              )}
              <button type="submit" className="story-editor__publish" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save changes'}
              </button>
            </>
          )}
        </div>
      </form>
    </section>
  )
}

export default StoryEditor
