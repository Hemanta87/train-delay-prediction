import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './Login.css';

function Login({ onLogin }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [loginAttempts, setLoginAttempts] = useState(0);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    // Check if user exists in registered users
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.username === formData.username && u.password === formData.password);

    if (user) {
      localStorage.setItem(
        'user',
        JSON.stringify({
          username: formData.username,
          ...(user.email ? { email: user.email } : {})
        })
      );
      onLogin();
      navigate('/dashboard');
    } else if (formData.username && formData.password) {
      // For demo purposes, allow any login if no users are registered
      if (users.length === 0) {
        localStorage.setItem('user', JSON.stringify({ username: formData.username }));
        onLogin();
        navigate('/dashboard');
      } else {
        const newAttempts = loginAttempts + 1;
        setLoginAttempts(newAttempts);
        
        if (newAttempts >= 3) {
          setError('Invalid username or password. Don\'t have an account? Please register first.');
        } else {
          setError(`Invalid username or password (${3 - newAttempts} attempts remaining)`);
        }
      }
    } else {
      setError('Please enter both username and password');
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">🚂</div>
          <h1>Rail Delay Prediction</h1>
          <p>Sign in to access your dashboard</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="error-message">{error}</div>}

          <div className="form-group">
            <label htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              name="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="Enter your username"
              required
            />
          </div>

          <div className="form-group">
            <div className="login-label-row">
              <label htmlFor="password">Password</label>
              <Link to="/forgot-password" className="forgot-password-link">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          <button type="submit" className="login-btn">
            Sign In
          </button>
        </form>

        <div className="login-footer">
          <p className="footer-main">Don't have an account?</p>
          <Link to="/register" className="register-link">→ Register First</Link>
          <p className="demo-note">Demo: Any username/password works if no users registered</p>
        </div>
      </div>
    </div>
  );
}

export default Login;
