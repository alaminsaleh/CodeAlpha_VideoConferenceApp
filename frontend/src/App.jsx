import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Room from './pages/Room.jsx';
import { useAuth } from './context/AuthContext.jsx';

function Private({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  // after login, come back to the meeting link
  return user ? children : <Navigate to="/login" state={{ from: location.pathname }} />;
}

export default function App() {
  const { pathname } = useLocation();
  const inMeeting = pathname.startsWith('/room/');

  return (
    <div className="flex min-h-screen flex-col">
      {!inMeeting && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/room/:code" element={<Private><Room /></Private>} />
      </Routes>
    </div>
  );
}
