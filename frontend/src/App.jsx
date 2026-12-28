import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { NotificationProvider } from './context/NotificationContext'
import Welcome from './components/Welcome'
import Login from './components/Login'
import Register from './components/Register'
import ForgotPassword from './components/ForgotPassword'
import Dashboard from './components/Dashboard'
import Home from './components/Home'
import SearchResults from './components/SearchResults'
import TrainTracking from './components/TrainTracking'
import TrainDetails from './components/TrainDetails'
import AlternativeTransport from './components/AlternativeTransport'
import TrainRankings from './components/TrainRankings'
import './App.css'

function App() {
  const [isAuthenticated, setIsAuthenticated] = React.useState(() => {
    // Check if user is already logged in from localStorage
    return localStorage.getItem('user') !== null
  })

  const [user, setUser] = React.useState(() => {
    const userData = localStorage.getItem('user')
    return userData ? JSON.parse(userData) : null
  })

  const handleLogin = (userData) => {
    setIsAuthenticated(true)
    setUser(userData)
  }

  return (
    <Router>
      <NotificationProvider userId={user?.username || 'guest'}>
        <AppShell isAuthenticated={isAuthenticated} setIsAuthenticated={setIsAuthenticated} user={user} handleLogin={handleLogin} />
      </NotificationProvider>
    </Router>
  )
}

function AppShell({ isAuthenticated, setIsAuthenticated, user, handleLogin }) {
  const location = useLocation()
  const isWelcome = location.pathname === '/'
  const shellClass = isWelcome ? 'app app--welcome' : 'app app--shell'

  return (
    <div className={shellClass}>
        <Routes>
          <Route path="/" element={<Welcome />} />
          <Route 
            path="/register" 
            element={
              isAuthenticated ? 
              <Navigate to="/dashboard" /> : 
              <Register onRegister={() => setIsAuthenticated(true)} />
            } 
          />
          <Route 
            path="/login" 
            element={
              isAuthenticated ? 
              <Navigate to="/dashboard" /> : 
              <Login onLogin={handleLogin} />
            } 
          />
          <Route 
            path="/forgot-password" 
            element={
              isAuthenticated ? 
              <Navigate to="/dashboard" /> : 
              <ForgotPassword />
            } 
          />
          <Route 
            path="/dashboard" 
            element={
              isAuthenticated ? 
              <Dashboard /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/home" 
            element={
              isAuthenticated ? 
              <Home /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/search" 
            element={
              isAuthenticated ? 
              <SearchResults /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/track/:trainId" 
            element={
              isAuthenticated ? 
              <TrainTracking /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/train/:trainId" 
            element={
              isAuthenticated ? 
              <TrainDetails /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/alternatives" 
            element={
              isAuthenticated ? 
              <AlternativeTransport /> : 
              <Navigate to="/login" />
            } 
          />
          <Route 
            path="/rankings" 
            element={
              isAuthenticated ? 
              <TrainRankings /> : 
              <Navigate to="/login" />
            } 
          />
          <Route path="/*" element={<Navigate to="/" />} />
        </Routes>
    </div>
  )
}

export default App
