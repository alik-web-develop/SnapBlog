import { Link } from 'react-router-dom'
import './Footer.scss'

function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <Link className="footer__brand" to="/">SnapBlog</Link>
        <p>Copyright © {new Date().getFullYear()} SnapBlog</p>
      </div>
    </footer>
  )
}

export default Footer
