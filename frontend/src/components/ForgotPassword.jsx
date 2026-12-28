import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './ForgotPassword.css';

function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const users = () => JSON.parse(localStorage.getItem('users') || '[]');

  const handleStep1 = (e) => {
    e.preventDefault();
    setError('');
    const name = username.trim();
    if (!name) {
      setError('Please enter your username');
      return;
    }
    const list = users();
    if (list.length === 0) {
      setError('No registered accounts found. Please register first, then you can reset your password here.');
      return;
    }
    const found = list.some((u) => u.username === name);
    if (!found) {
      setError('No account found with that username. Check the spelling or register a new account.');
      return;
    }
    setStep(2);
  };

  const handleStep2 = (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    const list = users();
    const idx = list.findIndex((u) => u.username === username.trim());
    if (idx === -1) {
      setError('User no longer found. Start again.');
      setStep(1);
      return;
    }
    list[idx] = { ...list[idx], password: newPassword };
    localStorage.setItem('users', JSON.stringify(list));
    setSuccess('Your password has been updated. Redirecting to sign in...');
    setTimeout(() => navigate('/login'), 2000);
  };

  return (
    <div className="forgot-container">
      <div className="forgot-card">
        <div className="forgot-header">
          <div className="forgot-logo">🚂</div>
          <h1>Reset password</h1>
          <p>
            {step === 1
              ? 'Enter your username to create a new password'
              : 'Choose a new password for your account'}
          </p>
        </div>

        {step === 1 && (
          <form onSubmit={handleStep1} className="forgot-form">
            {error && <div className="forgot-error">{error}</div>}
            <div className="form-group">
              <label htmlFor="fp-username">Username</label>
              <input
                id="fp-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your registered username"
                autoComplete="username"
                required
              />
            </div>
            <button type="submit" className="forgot-btn">
              Continue
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleStep2} className="forgot-form">
            {error && <div className="forgot-error">{error}</div>}
            {success && <div className="forgot-success">{success}</div>}
            <p className="forgot-hint">
              Resetting password for: <strong>{username.trim()}</strong>
            </p>
            <div className="form-group">
              <label htmlFor="fp-new">New password</label>
              <input
                id="fp-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                autoComplete="new-password"
                required
                minLength={6}
              />
            </div>
            <div className="form-group">
              <label htmlFor="fp-confirm">Confirm new password</label>
              <input
                id="fp-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
                required
                minLength={6}
              />
            </div>
            <button type="submit" className="forgot-btn" disabled={!!success}>
              Save new password
            </button>
            <button
              type="button"
              className="forgot-back"
              onClick={() => {
                setStep(1);
                setNewPassword('');
                setConfirmPassword('');
                setError('');
              }}
              disabled={!!success}
            >
              ← Different username
            </button>
          </form>
        )}

        <div className="forgot-footer">
          <Link to="/login" className="forgot-link-login">
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;
