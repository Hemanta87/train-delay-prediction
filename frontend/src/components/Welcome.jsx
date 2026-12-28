import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Welcome.css';

function Welcome() {
  const navigate = useNavigate();

  const features = [
    {
      icon: '🤖',
      title: 'AI-Powered Predictions',
      description: 'Machine learning models predict train delays with 83%+ accuracy',
      color: '#667eea'
    },
    {
      icon: '📍',
      title: 'Real-Time Tracking',
      description: 'Track your train live on an interactive map with auto-updates',
      color: '#764ba2'
    },
    {
      icon: '🚌',
      title: 'Smart Alternatives',
      description: 'Get instant suggestions for buses, flights, and cars when delays occur',
      color: '#f093fb'
    },
    {
      icon: '📊',
      title: 'Delay Analytics',
      description: 'View detailed delay patterns and historical data insights',
      color: '#4facfe'
    }
  ];

  return (
    <div className="welcome-page">
      {/* Blurred Train Background */}
      <div className="background-image"></div>

      {/* Hero Section */}
      <div className="hero-section">
        <div className="hero-content">
          <h1 className="main-title">
            <span className="title-line">Rail Delay</span>
            <span className="title-line highlight">Prediction System</span>
          </h1>
          
          <p className="subtitle">
            Powered by AI • Real-Time Tracking • Smart Alternatives
          </p>

          <div className="cta-buttons">
            <button 
              className="btn-get-started"
              onClick={() => navigate('/register')}
            >
              Get Started
              <span className="arrow">→</span>
            </button>
            <button 
              className="btn-demo"
              onClick={() => navigate('/login')}
            >
              Sign In
            </button>
            <button 
              className="btn-demo"
              onClick={() => {
                document.querySelector('.features-section').scrollIntoView({ 
                  behavior: 'smooth' 
                });
              }}
            >
              Learn More
            </button>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="features-section">
        <h2 className="section-title">Why Choose Our System?</h2>
        
        <div className="features-carousel">
          {features.map((feature, index) => (
            <div 
              key={index}
              className="feature-card"
              style={{ '--feature-color': feature.color }}
            >
              <div className="feature-icon">{feature.icon}</div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* How It Works */}
      <div className="how-it-works">
        <h2 className="section-title">How It Works</h2>
        <div className="steps-grid">
          <div className="step-card">
            <div className="step-icon">🔍</div>
            <h3>Search</h3>
            <p>Enter your source and destination stations</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card">
            <div className="step-icon">🤖</div>
            <h3>Predict</h3>
            <p>AI analyzes patterns and predicts delays</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card">
            <div className="step-icon">📍</div>
            <h3>Track</h3>
            <p>Monitor your train in real-time on map</p>
          </div>
          <div className="step-arrow">→</div>
          <div className="step-card">
            <div className="step-icon">🎯</div>
            <h3>Decide</h3>
            <p>Get alternative options if delayed</p>
          </div>
        </div>
      </div>

      {/* Final CTA */}
      <div className="final-cta">
        <h2>Ready to Get Started?</h2>
        <p>Experience the future of train travel predictions</p>
        <div className="cta-buttons">
          <button 
            className="btn-start-now"
            onClick={() => navigate('/register')}
          >
            Create Account
            <span className="arrow">→</span>
          </button>
          <button 
            className="btn-start-now secondary"
            onClick={() => navigate('/login')}
          >
            Sign In
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="welcome-footer">
        <p>© 2026 Rail Delay Prediction System | Powered by AI & Machine Learning</p>
      </footer>
    </div>
  );
}

export default Welcome;
