import { Route, Routes } from 'react-router-dom'
import MainLayout from './layouts/MainLayout.jsx'
import Home from './pages/Home/Home.jsx'
import Explore from './pages/Explore/Explore.jsx'
import PostDetails from './pages/PostDetails/PostDetails.jsx'
import CreatePost from './pages/CreatePost/CreatePost.jsx'
import EditPost from './pages/EditPost/EditPost.jsx'
import Login from './pages/Login/Login.jsx'
import Register from './pages/Register/Register.jsx'
import Profile from './pages/Profile/Profile.jsx'
import NotFound from './pages/NotFound/NotFound.jsx'
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.jsx'

function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
        <Route path="explore" element={<Explore />} />
        <Route path="post/:id" element={<PostDetails />} />
        <Route
          path="post/:id/edit"
          element={<ProtectedRoute><EditPost /></ProtectedRoute>}
        />
        <Route
          path="create"
          element={<ProtectedRoute><CreatePost /></ProtectedRoute>}
        />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route
          path="profile"
          element={<ProtectedRoute><Profile /></ProtectedRoute>}
        />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

export default App
