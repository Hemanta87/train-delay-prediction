import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Notifications from './Notifications';
import './Dashboard.css';

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState({
    totalTrains: 0,
    totalStations: 0,
    avgDelay: 0,
    activeTrains: 0
  });
  const [showSearchLog, setShowSearchLog] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [recentSearches, setRecentSearches] = useState([]);

  const loadRecentSearches = () => {
    const searches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
    setRecentSearches(searches);
  };

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      let parsed = JSON.parse(userData);
      const users = JSON.parse(localStorage.getItem('users') || '[]');
      const registered = users.find((u) => u.username === parsed.username);
      if (registered?.email && !parsed.email) {
        parsed = { ...parsed, email: registered.email };
        localStorage.setItem('user', JSON.stringify(parsed));
      }
      setUser(parsed);
    }

    loadRecentSearches();
    
    // Simulated stats (in production, fetch from API)
    setStats({
      totalTrains: 20,
      totalStations: 50,
      avgDelay: 12.5,
      activeTrains: 15
    });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('user');
    navigate('/');
  };

  const toggleSearchLog = () => {
    if (!showSearchLog) setShowProfile(false);
    setShowSearchLog(!showSearchLog);
    if (!showSearchLog) loadRecentSearches();
  };

  const toggleProfile = () => {
    if (!showProfile) {
      setShowSearchLog(false);
      loadRecentSearches();
    }
    setShowProfile(!showProfile);
  };

  const closeProfile = () => setShowProfile(false);

  const clearSearchLog = () => {
    localStorage.removeItem('recentSearches');
    setRecentSearches([]);
  };

  const displayEmail = useMemo(() => {
    if (!user?.username) return null;
    if (user.email) return user.email;
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    return users.find((u) => u.username === user.username)?.email ?? null;
  }, [user]);

  return (
    <div className="dashboard">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/rankings">Rankings</Link>
          <button onClick={toggleSearchLog} className="search-log-btn">
            📋 Search Log
          </button>
          <Notifications />
          <button type="button" onClick={toggleProfile} className="profile-btn">
            Profile
          </button>
          <button type="button" onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </nav>

      {showProfile && (
        <div
          className="search-log-modal"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeProfile();
          }}
        >
          <div className="search-log-content profile-modal-inner" role="dialog" aria-labelledby="profile-modal-title">
            <div className="search-log-header profile-modal-header">
              <h2 id="profile-modal-title">Your profile</h2>
              <button type="button" onClick={closeProfile} className="close-btn" aria-label="Close profile">
                ×
              </button>
            </div>
            <div className="search-log-body profile-modal-body">
              <dl className="dashboard-profile-dl profile-modal-dl">
                <div className="dashboard-profile-row">
                  <dt>Username</dt>
                  <dd>{user?.username || '—'}</dd>
                </div>
                <div className="dashboard-profile-row">
                  <dt>Email</dt>
                  <dd>
                    {displayEmail ? (
                      <a href={`mailto:${displayEmail}`}>{displayEmail}</a>
                    ) : (
                      <span className="dashboard-profile-muted">
                        Not set —{' '}
                        <Link to="/register" onClick={closeProfile}>
                          Register
                        </Link>{' '}
                        with an email, then log in again.
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <h3 className="profile-modal-section-title">Recent searches</h3>
              {recentSearches.length === 0 ? (
                <p className="dashboard-profile-empty profile-modal-empty">
                  No searches yet.{' '}
                  <Link to="/home" onClick={closeProfile}>
                    Find trains
                  </Link>
                  .
                </p>
              ) : (
                <>
                  <ul className="dashboard-profile-search-list profile-modal-search-list">
                    {recentSearches.map((search, index) => (
                      <li
                        key={`${search.timestamp || index}-${search.from}-${search.to}`}
                        className="dashboard-profile-search-item"
                      >
                        <span className="dashboard-profile-route">
                          <span>{search.from}</span>
                          <span className="dashboard-profile-arrow" aria-hidden>
                            →
                          </span>
                          <span>{search.to}</span>
                        </span>
                        <span className="dashboard-profile-search-meta">{search.date}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="profile-modal-footer-actions">
                    <button type="button" className="clear-btn" onClick={clearSearchLog}>
                      Clear all searches
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showSearchLog && (
        <div className="search-log-modal">
          <div className="search-log-content">
            <div className="search-log-header">
              <h2>📋 Search Log</h2>
              <button onClick={toggleSearchLog} className="close-btn">×</button>
            </div>
            <div className="search-log-body">
              {recentSearches.length === 0 ? (
                <p className="no-searches">No recent searches found</p>
              ) : (
                <div className="search-list">
                  {recentSearches.map((search, index) => (
                    <div key={index} className="search-item">
                      <div className="search-route">
                        <span className="search-from">{search.from}</span>
                        <span className="search-arrow">→</span>
                        <span className="search-to">{search.to}</span>
                      </div>
                      <div className="search-meta">
                        <span className="search-date">{search.date}</span>
                        <span className="search-train">{search.trainNumber || 'N/A'}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="search-log-footer">
              <button onClick={clearSearchLog} className="clear-btn">
                Clear All
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="container">
        <div className="dashboard-header">
          <h1>Welcome, {user?.username || 'User'}! 👋</h1>
          <p>Monitor train delays and get real-time predictions</p>
        </div>

        <div className="dashboard-actions">
          <div className="actions-grid">
            <Link to="/home" className="action-card">
              <div className="action-icon">🔍</div>
              <h3>Search Trains</h3>
              <p>Find trains between stations</p>
            </Link>

            <Link to="/track/TR001" className="action-card">
              <div className="action-icon">📍</div>
              <h3>Track Train</h3>
              <p>Real-time train location</p>
            </Link>

            <Link to="/rankings" className="action-card">
              <div className="action-icon">🏆</div>
              <h3>Train Rankings</h3>
              <p>Most & least punctual trains</p>
            </Link>

            <Link to="/train/TR001" className="action-card">
              <div className="action-icon">📊</div>
              <h3>Train Details</h3>
              <p>View schedule and delays</p>
            </Link>

            <Link to="/alternatives" className="action-card">
              <div className="action-icon">🚌</div>
              <h3>Alternatives</h3>
              <p>Other transport options</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
