import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { getStations } from '../services/api';
import './Home.css';

function Home() {
  const navigate = useNavigate();
  const [stations, setStations] = useState([]);
  const [formData, setFormData] = useState({
    source: '',
    destination: '',
    date: ''
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStations();
  }, []);

  const fetchStations = async () => {
    try {
      const data = await getStations();
      setStations(data);
    } catch (error) {
      console.error('Error fetching stations:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    console.log('Search form submitted:', formData);

    try {
      // Get station names for the search log
      const sourceStation = stations.find(s => s.StationID === formData.source);
      const destStation = stations.find(s => s.StationID === formData.destination);
      
      // Save to recent searches
      const recentSearches = JSON.parse(localStorage.getItem('recentSearches') || '[]');
      const newSearch = {
        from: sourceStation ? sourceStation.StationName : formData.source,
        to: destStation ? destStation.StationName : formData.destination,
        date: new Date().toLocaleDateString(),
        trainNumber: null,
        timestamp: new Date().toISOString()
      };
      
      // Add to beginning of array and keep only last 10 searches
      recentSearches.unshift(newSearch);
      if (recentSearches.length > 10) {
        recentSearches.pop();
      }
      localStorage.setItem('recentSearches', JSON.stringify(recentSearches));
      
      // Store search params in localStorage
      localStorage.setItem('searchParams', JSON.stringify(formData));
      
      // Navigate to search page with state
      navigate('/search', { state: formData });
    } catch (error) {
      console.error('Error searching trains:', error);
      setLoading(false);
    }
  };

  return (
    <div className="home">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <button onClick={() => { localStorage.removeItem('user'); navigate('/'); }} className="logout-btn">Logout</button>
        </div>
      </nav>

      <div className="home-container">
        <div className="home-header">
          <h1>Find Your Train 🚆</h1>
          <p>Search for trains and predict delays with AI-powered insights</p>
        </div>

        <div className="search-card">
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="input-group">
                <label htmlFor="source">Source Station</label>
                <select
                  id="source"
                  name="source"
                  value={formData.source}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Source Station</option>
                  {stations.map(station => (
                    <option key={station.StationID} value={station.StationID}>
                      {station.StationName} - {station.City}
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-group">
                <label htmlFor="destination">Destination Station</label>
                <select
                  id="destination"
                  name="destination"
                  value={formData.destination}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Destination Station</option>
                  {stations.map(station => (
                    <option key={station.StationID} value={station.StationID}>
                      {station.StationName} - {station.City}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-row">
              <div className="input-group">
                <label htmlFor="date">Date of Journey</label>
                <input
                  type="date"
                  id="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  required
                  min={new Date().toISOString().split('T')[0]}
                />
              </div>
            </div>

            <button type="submit" className="search-btn" disabled={loading}>
              {loading ? 'Searching...' : 'Search Trains'}
            </button>
          </form>
        </div>

        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">🤖</div>
            <h3>AI-Powered Predictions</h3>
            <p>Machine learning models predict train delays with high accuracy</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">📍</div>
            <h3>Real-Time Tracking</h3>
            <p>Track your train's current location and status</p>
          </div>

          <div 
            className="feature-card clickable"
            onClick={() => {
              if (formData.source && formData.destination) {
                localStorage.setItem('altTransportParams', JSON.stringify({
                  source: formData.source,
                  destination: formData.destination,
                  trainDelay: 15
                }));
                navigate('/alternatives');
              } else {
                alert('Please select source and destination stations first!');
              }
            }}
          >
            <div className="feature-icon">🚌</div>
            <h3>Alternative Options</h3>
            <p>Get suggestions for other transport modes when delays occur</p>
            <span className="click-hint">Click to explore →</span>
          </div>

          <div className="feature-card">
            <div className="feature-icon">📊</div>
            <h3>Delay Analytics</h3>
            <p>View detailed delay patterns and historical data</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;
