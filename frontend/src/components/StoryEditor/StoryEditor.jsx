import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Eye, ImagePlus, Trash2, Upload } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { usePosts } from '../../context/usePosts.js'
import {
  clearCreationDraft,
  loadCreationDraft,
  saveCreationDraft,
  calculateReadingTime,
} from '../../services/postStorage.js'
import {
  createImageObjectUrl,
  deleteImage,
  getImageBlob,
  revokeImageObjectUrl,
  saveImage,
} from '../../services/imageStorage.js'
import './StoryEditor.scss'

const categories = ['Technology', 'Design', 'Lifestyle', 'Culture', 'Productivity']
const emptyForm = { title: '', excerpt: '', category: '', content: '', coverImage: '' }

function getInitials(name) {
  return name.split(' ').map((part) => part[0]).join('').slice(0, 2)
}

function StoryEditor({ mode = 'create', post = null }) {
  const navigate = useNavigate()
  const { createPost, updatePost } = usePosts()
  const [form, setForm] = useState(() => {
    if (mode === 'edit' && post) {
      return {
        title: post.title,
        excerpt: post.excerpt,
        category: post.category,
        content: post.content,
        coverImage: post.coverImage?.startsWith('idb://') ? post.coverImage : '',
      }
    }

    const draft = loadCreationDraft()
    return draft ? { ...emptyForm, ...draft } : emptyForm
  })
  const [errors, setErrors] = useState({})
  const [draftStatus, setDraftStatus] = useState(mode === 'create' && loadCreationDraft() ? 'Draft restored' : '')
  const [imageStatus, setImageStatus] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [isPreview, setIsPreview] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const objectUrlRef = useRef('')
  const initialFormRef = useRef(JSON.stringify(form))

  useEffect(() => {
    let isMounted = true

    const restoreImage = async () => {
      if (!form.coverImage?.startsWith('idb://')) {
        setPreviewUrl('')
        return
      }

      try {
        const blob = await getImageBlob(form.coverImage)
        if (!isMounted) return

        if (objectUrlRef.current) revokeImageObjectUrl(objectUrlRef.current)
        objectUrlRef.current = blob ? createImageObjectUrl(blob) : ''
        setPreviewUrl(objectUrlRef.current)
      } catch {
        setImageStatus('The saved cover image could not be restored.')
      }
    }

    restoreImage()

    return () => {
      isMounted = false
    }
  }, [form.coverImage])

  useEffect(() => () => {
    if (objectUrlRef.current) revokeImageObjectUrl(objectUrlRef.current)
  }, [])

  useEffect(() => {
    if (mode !== 'create') return undefined

    const timeoutId = window.setTimeout(() => {
      if (JSON.stringify(form) === initialFormRef.current) return

      try {
        saveCreationDraft(form)
        setDraftStatus('Draft saved')
      } catch {
        setDraftStatus('Draft could not be saved')
      }
    }, 800)

    return () => window.clearTimeout(timeoutId)
  }, [form, mode])

  useEffect(() => {
    if (mode !== 'create') return undefined

    const handleBeforeUnload = (event) => {
      if (JSON.stringify(form) === initialFormRef.current) return undefined
      event.preventDefault()
      event.returnValue = ''
      return ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [form, mode])

  const updateField = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: '' }))
    if (mode === 'create') setDraftStatus('Unsaved changes')
  }

  const validate = () => {
    const nextErrors = {}
    const title = form.title.trim()
    const excerpt = form.excerpt.trim()
    const content = form.content.trim()

    if (!title) nextErrors.title = 'Title is required.'
    else if (title.length < 5 || title.length > 120) nextErrors.title = 'Use 5 to 120 characters.'

    if (!excerpt) nextErrors.excerpt = 'Excerpt is required.'
    else if (excerpt.length < 10 || excerpt.length > 250) nextErrors.excerpt = 'Use 10 to 250 characters.'

    if (!form.category) nextErrors.category = 'Choose a category.'
    if (content.length < 50) nextErrors.content = 'Article content must contain at least 50 characters.'

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleImage = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setImageStatus('Choose a JPEG, PNG or WebP image.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageStatus('Cover images must be 5 MB or smaller.')
      return
    }

    const decoder = new Image()
    const temporaryUrl = createImageObjectUrl(file)

    decoder.onload = async () => {
      revokeImageObjectUrl(temporaryUrl)
      const imageId = `idb://covers/${crypto.randomUUID()}`

      try {
        await saveImage(imageId, file)
        const previousImage = form.coverImage

        if (objectUrlRef.current) revokeImageObjectUrl(objectUrlRef.current)
        objectUrlRef.current = createImageObjectUrl(file)
        setPreviewUrl(objectUrlRef.current)
        setForm((current) => ({ ...current, coverImage: imageId }))
        setImageStatus('Cover image ready.')

        if (previousImage?.startsWith('idb://') && previousImage !== imageId) {
          await deleteImage(previousImage)
        }
      } catch {
        setImageStatus('The cover image could not be saved in this browser.')
      }
    }

    decoder.onerror = () => {
      revokeImageObjectUrl(temporaryUrl)
      setImageStatus('The selected image could not be decoded.')
    }

    decoder.src = temporaryUrl
  }

  const removeImage = async () => {
    const previousImage = form.coverImage

    if (objectUrlRef.current) {
      revokeImageObjectUrl(objectUrlRef.current)
      objectUrlRef.current = ''
    }

    setPreviewUrl('')
    setForm((current) => ({ ...current, coverImage: '' }))
    setImageStatus('Cover image removed.')

    if (previousImage?.startsWith('idb://')) {
      try {
        await deleteImage(previousImage)
      } catch {
        setImageStatus('The cover image could not be removed from browser storage.')
      }
    }
  }

  const saveDraft = () => {
    try {
      saveCreationDraft(form)
      initialFormRef.current = JSON.stringify(form)
      setDraftStatus('Draft saved')
    } catch {
      setDraftStatus('Draft could not be saved')
    }
  }

  const discardDraft = () => {
    if (!window.confirm('Discard this draft?')) return

    try {
      clearCreationDraft()
      setForm(emptyForm)
      setErrors({})
      setDraftStatus('Draft discarded')
      initialFormRef.current = JSON.stringify(emptyForm)

      if (form.coverImage?.startsWith('idb://')) {
        deleteImage(form.coverImage).catch(() => {})
      }
    } catch {
      setDraftStatus('Draft could not be discarded')
    }
  }

  const submitStory = async (event) => {
    event.preventDefault()
    if (isSubmitting || !validate()) return

    setIsSubmitting(true)

    try {
      if (mode === 'edit') {
        const updatedPost = updatePost(post.id, form)
        if (!updatedPost) throw new Error('Story not found')
        navigate(`/post/${updatedPost.id}`)
      } else {
        const createdPost = createPost(form)
        clearCreationDraft()
        initialFormRef.current = JSON.stringify(emptyForm)
        navigate(`/post/${createdPost.id}`)
      }
    } catch {
      setErrors({ form: 'The story could not be saved. Please try again.' })
      setIsSubmitting(false)
    }
  }

  const wordCount = form.content.trim() ? form.content.trim().split(/\s+/).length : 0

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
            <span>{getInitials('Demo Author')} · Demo Author</span>
            <span>{calculateReadingTime(form.content)}</span>
          </div>
        </header>
        {(previewUrl || form.coverImage) && (
          <img
            className="story-preview__cover"
            src={previewUrl || form.coverImage}
            alt="Selected story cover"
            onError={(event) => { event.currentTarget.src = '/covers/quiet-tools.svg' }}
          />
        )}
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

      <form className="story-editor__form" onSubmit={submitStory} noValidate>
        {errors.form && <p className="story-editor__form-error" role="alert">{errors.form}</p>}

        <div className="story-editor__cover">
          <label>Cover image</label>
          {previewUrl ? (
            <div className="story-editor__cover-preview">
              <img src={previewUrl} alt="Selected cover preview" />
              <button type="button" onClick={removeImage}>
                <Trash2 size={16} aria-hidden="true" />
                Remove
              </button>
            </div>
          ) : (
            <label className="story-editor__upload" htmlFor="cover-image">
              <ImagePlus size={24} aria-hidden="true" />
              <span>Choose a cover image</span>
              <small>JPEG, PNG or WebP, up to 5 MB</small>
            </label>
          )}
          <input
            id="cover-image"
            className="story-editor__file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImage}
          />
          {imageStatus && <p className="story-editor__field-status" role="status">{imageStatus}</p>}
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

        {mode === 'create' && (
          <div className="story-editor__draft-status" role="status">{draftStatus}</div>
        )}

        <div className="story-editor__actions">
          {mode === 'create' && (
            <>
              <button type="button" className="story-editor__secondary" onClick={saveDraft}>Save draft</button>
              <button type="button" className="story-editor__secondary" onClick={discardDraft}>Discard draft</button>
            </>
          )}
          <button type="button" className="story-editor__secondary" onClick={() => setIsPreview(true)}>
            <Eye size={17} aria-hidden="true" /> Preview
          </button>
          <button type="submit" className="story-editor__publish" disabled={isSubmitting}>
            <Upload size={17} aria-hidden="true" />
            {isSubmitting ? 'Saving...' : mode === 'edit' ? 'Save changes' : 'Publish story'}
          </button>
        </div>
      </form>
    </section>
  )
}

export default StoryEditor
