import { useEffect, useRef, useState } from 'react'
import { LogOut, PenLine, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth.js'
import './UserMenu.scss'

function UserMenu() {
  const { user, signOut } = useAuth()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef(null)
  const initials = user.displayName.split(' ').map((part) => part[0]).join('').slice(0, 2)

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setIsOpen(false)
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  const closeMenu = () => setIsOpen(false)

  return (
    <div className="header__user-wrap" ref={menuRef}>
      <button
        className="header__avatar-button"
        type="button"
        aria-label="Open user menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
      >
        {initials}
      </button>

      {isOpen && (
        <div className="header__user-menu">
          <Link to="/profile" onClick={closeMenu}><UserRound size={16} />My profile</Link>
          <Link to="/create" onClick={closeMenu}><PenLine size={16} />Write a story</Link>
          <button type="button" onClick={() => { closeMenu(); signOut() }}>
            <LogOut size={16} />Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default UserMenu
