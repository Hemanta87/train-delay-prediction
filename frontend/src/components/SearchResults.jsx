import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { searchTrains, getStations } from '../services/api';
import NotificationSettings from './NotificationSettings';
import './SearchResults.css';

function SearchResults() {
  const location = useLocation();
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState({});
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useState({});
  const [expandedTrain, setExpandedTrain] = useState(null);

  useEffect(() => {
    const params = location.state || JSON.parse(localStorage.getItem('searchParams') || '{}');
    setSearchParams(params);
    fetchData(params);
  }, [location]);

  const fetchData = async (params) => {
    try {
      setLoading(true);
      const [trainData, stationData] = await Promise.all([
        searchTrains(params.source, params.destination, params.date),
        getStations()
      ]);

      setTrains(trainData);
      
      // Create station lookup map
      const stationMap = {};
      stationData.forEach(station => {
        stationMap[station.StationID] = station;
      });
      setStations(stationMap);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDelayBadge = (delay) => {
    if (delay <= 5) return <span className="badge badge-success">On Time</span>;
    if (delay <= 15) return <span className="badge badge-warning">{delay} min delay</span>;
    return <span className="badge badge-danger">{delay} min delay</span>;
  };

  const renderDelayReasons = (delayReasons) => {
    if (!delayReasons || Object.keys(delayReasons).length === 0) {
      return <p className="no-delay-reasons">No historical delay data available</p>;
    }

    const colors = ['#667eea', '#764ba2', '#f093fb', '#f5576c', '#4facfe', '#00f2fe'];
    const maxValue = Math.max(...Object.values(delayReasons));

    return (
      <div className="delay-reasons-container">
        <h4>📊 Common Delay Reasons</h4>
        <div className="delay-reasons-list">
          {Object.entries(delayReasons)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map((reason, index) => {
              const percentage = (reason[1] / maxValue) * 100;
              return (
                <div key={index} className="delay-reason-item">
                  <div className="reason-info">
                    <span className="reason-text">{reason[0]}</span>
                    <span className="reason-frequency">{reason[1]} times</span>
                  </div>
                  <div className="reason-progress">
                    <div 
                      className="reason-progress-bar"
                      style={{ 
                        width: `${percentage}%`,
                        background: `linear-gradient(90deg, ${colors[index % colors.length]}, ${colors[(index + 1) % colors.length]})`
                      }}
                    ></div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="search-results">
        <div className="loading">Searching for trains...</div>
      </div>
    );
  }

  return (
    <div className="search-results">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/rankings">Rankings</Link>
          <button onClick={() => { localStorage.removeItem('user'); window.location.href = '/'; }} className="logout-btn">Logout</button>
        </div>
      </nav>

      <div className="container">
        <div className="results-header">
          <h1>Search Results</h1>
          <div className="route-info">
            <span className="station-name">{stations[searchParams.source]?.StationName || searchParams.source}</span>
            <span className="arrow">→</span>
            <span className="station-name">{stations[searchParams.destination]?.StationName || searchParams.destination}</span>
          </div>
          <p className="date-info">Date: {searchParams.date}</p>
        </div>

        {trains.length === 0 ? (
          <div className="no-results">
            <p>No trains found for this route</p>
            <Link to="/home" className="btn btn-primary">Search Again</Link>
          </div>
        ) : (
          <div className="trains-list">
            {trains.map(train => (
              <div key={train.TrainID} className="train-card">
                <div className="train-header">
                  <div>
                    <h3>{train.TrainName}</h3>
                    <p className="train-id">{train.TrainID} • {train.TrainType}</p>
                  </div>
                  {getDelayBadge(train.PredictedDelay)}
                </div>

                <div className="train-schedule">
                  <div className="schedule-item">
                    <div className="time">{train.DepartureTime}</div>
                    <div className="label">Departure</div>
                  </div>
                  <div className="schedule-item">
                    <div className="duration">→</div>
                  </div>
                  <div className="schedule-item">
                    <div className="time">{train.ArrivalTime}</div>
                    <div className="label">Arrival</div>
                  </div>
                  <div className="schedule-item">
                    <div className="distance">{train.Distance} km</div>
                    <div className="label">Distance</div>
                  </div>
                </div>

                <div className="train-classes">
                  <strong>Classes:</strong> {train.Classes}
                </div>

                <div className="train-actions">
                  <NotificationSettings 
                    trainId={train.TrainID} 
                    trainName={train.TrainName}
                    predictedDelay={train.PredictedDelay}
                  />
                </div>

                {train.PredictedDelay > 5 && (
                  <>
                    <button 
                      className="btn btn-toggle-reasons"
                      onClick={() => setExpandedTrain(expandedTrain === train.TrainID ? null : train.TrainID)}
                    >
                      {expandedTrain === train.TrainID ? '▼ Hide' : '▶ View'} Delay Reasons
                    </button>

                    {expandedTrain === train.TrainID && (
                      <div className="train-delay-reasons">
                        {renderDelayReasons(train.DelayReasons)}
                      </div>
                    )}
                  </>
                )}

                <div className="train-actions">
                  <Link
                    to={`/train/${train.TrainID}?source=${encodeURIComponent(searchParams.source || '')}&destination=${encodeURIComponent(searchParams.destination || '')}`}
                    className="btn btn-secondary"
                  >
                    View Details
                  </Link>
                  <Link
                    to={`/track/${train.TrainID}?source=${encodeURIComponent(searchParams.source || '')}&destination=${encodeURIComponent(searchParams.destination || '')}`}
                    className="btn btn-primary"
                  >
                    Track Train
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default SearchResults;
