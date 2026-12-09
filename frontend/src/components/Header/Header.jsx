import { useState } from 'react'
import { Menu, PenLine, Search, SquarePen, X } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import UserMenu from '../UserMenu/UserMenu.jsx'
import './Header.scss'

function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [mobileAuthError, setMobileAuthError] = useState('')
  const { isAuthenticated, signOut } = useAuth()
  const navigate = useNavigate()

  const closeMenu = () => setIsMenuOpen(false)

  const signOutFromMobile = async () => {
    setMobileAuthError('')
    try {
      await signOut()
      closeMenu()
      navigate('/', { replace: true })
    } catch {
      setMobileAuthError('Sign out failed. Please try again.')
    }
  }

  return (
    <header className="header">
      <div className="header__inner">
        <Link className="header__brand" to="/" aria-label="SnapBlog home" onClick={closeMenu}>
          <SquarePen className="header__brand-icon" size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>SnapBlog</span>
        </Link>

        <nav className="header__nav" aria-label="Primary navigation">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/explore">Explore</NavLink>
        </nav>

        <div className="header__actions">
          <Link className="header__icon-button" to="/explore?search=" aria-label="Search stories">
            <Search size={19} strokeWidth={1.8} aria-hidden="true" />
          </Link>
          <Link className="header__write-button" to="/create">
            <PenLine size={17} strokeWidth={1.8} aria-hidden="true" />
            <span>Write</span>
          </Link>
          {isAuthenticated ? <UserMenu /> : <Link className="header__sign-in" to="/login">Sign in</Link>}
        </div>

        <button
          className="header__menu-button"
          type="button"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
        >
          {isMenuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
      </div>

      {isMenuOpen && (
        <nav className="header__mobile-menu" aria-label="Mobile navigation">
          {mobileAuthError && <p role="alert">{mobileAuthError}</p>}
          <NavLink to="/" end onClick={closeMenu}>Home</NavLink>
          <NavLink to="/explore" onClick={closeMenu}>Explore</NavLink>
          <NavLink to="/create" onClick={closeMenu}>Write</NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/profile" onClick={closeMenu}>My profile</NavLink>
              <button type="button" onClick={signOutFromMobile}>Sign out</button>
            </>
          ) : (
            <NavLink to="/login" onClick={closeMenu}>Sign in</NavLink>
          )}
        </nav>
      )}
    </header>
  )
}

export default Header
