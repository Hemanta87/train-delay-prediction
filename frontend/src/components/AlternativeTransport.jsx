import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { getAlternatives, getStations } from '../services/api';
import './AlternativeTransport.css';

function AlternativeTransport() {
  const location = useLocation();
  const [alternatives, setAlternatives] = useState([]);
  const [routeInfo, setRouteInfo] = useState({});
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    source: '',
    destination: '',
    trainDelay: ''
  });
  const [stations, setStations] = useState([]);

  useEffect(() => {
    fetchStations();
    
    // Check if there are pre-filled parameters from Home page
    const altParams = localStorage.getItem('altTransportParams');
    if (altParams) {
      const params = JSON.parse(altParams);
      setFormData({
        source: params.source || '',
        destination: params.destination || '',
        trainDelay: params.trainDelay || ''
      });
      
      // Auto-submit if we have the parameters
      if (params.source && params.destination) {
        fetchAlternatives(params.source, params.destination, params.trainDelay);
      }
    }
  }, []);

  const fetchStations = async () => {
    try {
      const data = await getStations();
      setStations(data);
    } catch (error) {
      console.error('Error fetching stations:', error);
    }
  };

  const fetchAlternatives = async (source, destination, delay) => {
    setLoading(true);
    try {
      const data = await getAlternatives(
        source,
        destination,
        parseFloat(delay) || 0
      );
      setAlternatives(data.alternatives);
      setRouteInfo({
        source: data.source,
        destination: data.destination,
        distance: data.distance
      });
    } catch (error) {
      console.error('Error fetching alternatives:', error);
    } finally {
      setLoading(false);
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
    await fetchAlternatives(formData.source, formData.destination, formData.trainDelay);
  };

  const getTransportIcon = (type) => {
    switch (type) {
      case 'Flight': return '✈️';
      case 'Bus': return '🚌';
      case 'Car': return '🚗';
      default: return '🚀';
    }
  };

  const formatDuration = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  return (
    <div className="alternative-transport">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <button onClick={() => { localStorage.removeItem('user'); window.location.href = '/'; }} className="logout-btn">Logout</button>
        </div>
      </nav>

      <div className="container">
        <div className="alt-page-header">
          <h1>🚌 Alternative Transport</h1>
          <p>Find other travel options when trains are delayed</p>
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
                  <option value="">Select Source</option>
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
                  <option value="">Select Destination</option>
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
                <label htmlFor="trainDelay">Train Delay (minutes)</label>
                <input
                  type="number"
                  id="trainDelay"
                  name="trainDelay"
                  value={formData.trainDelay}
                  onChange={handleChange}
                  placeholder="Enter expected train delay"
                  min="0"
                />
              </div>
            </div>

            <button type="submit" className="search-btn" disabled={loading}>
              {loading ? 'Searching...' : 'Find Alternatives'}
            </button>
          </form>
        </div>

        {alternatives.length > 0 && (
          <div className="results-section">
            <h2>Available Options</h2>
            <div className="route-summary">
              <span className="route-from">{routeInfo.source}</span>
              <span className="route-arrow">→</span>
              <span className="route-to">{routeInfo.destination}</span>
              <span className="route-distance">({routeInfo.distance} km)</span>
            </div>

            <div className="alternatives-grid">
              {alternatives.map((alt, index) => (
                <div key={index} className={`alt-card ${alt.type === 'Flight' ? 'recommended' : ''}`}>
                  {alt.type === 'Flight' && (
                    <div className="recommended-badge">Recommended for long distance</div>
                  )}
                  <div className="alt-header">
                    <div className="alt-icon">{getTransportIcon(alt.type)}</div>
                    <h3>{alt.type}</h3>
                  </div>

                  <div className="alt-details">
                    <div className="detail-row">
                      <label>Duration:</label>
                      <span>{formatDuration(alt.duration)}</span>
                    </div>
                    <div className="detail-row">
                      <label>Departure:</label>
                      <span className="time-highlight">{alt.departure_time}</span>
                    </div>
                    <div className="detail-row">
                      <label>Estimated Cost:</label>
                      <span className="cost">₹{alt.cost}</span>
                    </div>
                    <div className="detail-row">
                      <label>Next Available:</label>
                      <span className="badge badge-info">{alt.next_available}</span>
                    </div>
                    <div className="detail-row">
                      <label>Delay Risk:</label>
                      <span className="badge badge-success">No Delay</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="comparison-note">
              <h3>💡 Tip</h3>
              <p>
                {alternatives.find(a => a.type === 'Flight') 
                  ? 'For distances over 500km, flights are often faster and comparable in cost when trains are significantly delayed.'
                  : 'For shorter distances, buses and cars provide flexible alternatives with no delay risk.'
                }
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AlternativeTransport;
