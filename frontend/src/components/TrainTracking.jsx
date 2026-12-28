import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import { trackTrain, getStations, getTrains } from '../services/api';
import { useNotifications } from '../context/NotificationContext';
import NotificationSettings from './NotificationSettings';
import L from 'leaflet';
import './TrainTracking.css';

// Fix for default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function TrainTracking() {
  const { trainId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [trainData, setTrainData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Search form state
  const [showSearch, setShowSearch] = useState(true);
  const [searchForm, setSearchForm] = useState({
    trainId: '',
    source: '',
    destination: ''
  });
  const [stations, setStations] = useState([]);
  const [trains, setTrains] = useState([]);
  const [searching, setSearching] = useState(false);
  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const sourceStationId = queryParams.get('source') || '';
  const destinationStationId = queryParams.get('destination') || '';

  useEffect(() => {
    // Load stations and trains for dropdown
    const loadData = async () => {
      try {
        const [stationsData, trainsData] = await Promise.all([
          getStations(),
          getTrains()
        ]);
        setStations(stationsData);
        setTrains(trainsData);
      } catch (error) {
        console.error('Error loading data:', error);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    if (trainId) {
      setShowSearch(false);
      setSearchForm(prev => ({
        ...prev,
        trainId,
        source: sourceStationId,
        destination: destinationStationId
      }));
      fetchTrainData();
      const interval = setInterval(fetchTrainData, 30000); // Update every 30 seconds
      return () => clearInterval(interval);
    }
  }, [trainId, sourceStationId, destinationStationId]);

  const handleSearchChange = (e) => {
    const { name, value } = e.target;
    setSearchForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    
    if (!searchForm.trainId) {
      alert('Please enter a Train ID');
      return;
    }

    const selectedTrainId = searchForm.trainId.trim();
    const selectedSource = searchForm.source || '';
    const selectedDestination = searchForm.destination || '';
    const query = new URLSearchParams();
    if (selectedSource) query.set('source', selectedSource);
    if (selectedDestination) query.set('destination', selectedDestination);
    const targetUrl = query.toString()
      ? `/track/${selectedTrainId}?${query.toString()}`
      : `/track/${selectedTrainId}`;

    setSearching(true);
    try {
      // If we are already on the same train route, force refresh data instead of no-op navigation.
      if (
        trainId === selectedTrainId &&
        sourceStationId === selectedSource &&
        destinationStationId === selectedDestination
      ) {
        setShowSearch(false);
        setLoading(true);
        await fetchTrainData(selectedTrainId);
      } else {
        // Navigate to the tracking page with the selected train
        navigate(targetUrl);
      }
    } catch (error) {
      console.error('Error tracking train:', error);
      alert('Error tracking train. Please try again.');
    } finally {
      setSearching(false);
    }
  };

  const handleQuickTrack = (trainId) => {
    navigate(`/track/${trainId}`);
  };

  const fetchTrainData = async (targetTrainId = trainId) => {
    try {
      console.log('Fetching train data for:', targetTrainId);
      const data = await trackTrain(targetTrainId);
      console.log('Train data received:', data);
      setTrainData(data);
    } catch (error) {
      console.error('Error tracking train:', error);
      console.error('Error details:', error.response?.data);
    } finally {
      setLoading(false);
    }
  };

  const displayedRoute = useMemo(() => {
    const fullRoute = trainData?.Route || [];
    if (!fullRoute.length) return fullRoute;

    if (!sourceStationId || !destinationStationId) return fullRoute;

    const sourceIndex = fullRoute.findIndex(stop => stop.StationID === sourceStationId);
    const destinationIndex = fullRoute.findIndex(stop => stop.StationID === destinationStationId);

    if (sourceIndex === -1 || destinationIndex === -1) return fullRoute;

    if (sourceIndex <= destinationIndex) {
      return fullRoute.slice(sourceIndex, destinationIndex + 1);
    }

    return fullRoute.slice(destinationIndex, sourceIndex + 1).reverse();
  }, [trainData, sourceStationId, destinationStationId]);

  const currentRouteIndex = useMemo(() => {
    if (!trainData?.CurrentStation?.StationID || !displayedRoute.length) return -1;
    return displayedRoute.findIndex(stop => stop.StationID === trainData.CurrentStation.StationID);
  }, [displayedRoute, trainData]);

  const directionAwareNextStation = useMemo(() => {
    if (!displayedRoute.length) return trainData?.NextStation;
    if (currentRouteIndex === -1) return trainData?.NextStation;

    const nextStop = displayedRoute[currentRouteIndex + 1];
    if (!nextStop) return trainData?.NextStation || displayedRoute[currentRouteIndex];

    return {
      StationID: nextStop.StationID,
      StationName: nextStop.StationName,
      City: nextStop.City,
      Latitude: nextStop.Latitude,
      Longitude: nextStop.Longitude
    };
  }, [displayedRoute, currentRouteIndex, trainData]);

  const createStationIcon = (isCurrent, isPassed) => {
    let iconUrl;
    if (isCurrent) {
      iconUrl = 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png';
    } else if (isPassed) {
      iconUrl = 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png';
    } else {
      iconUrl = 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png';
    }
    
    return new L.Icon({
      iconUrl: iconUrl,
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });
  };

  if (loading) {
    return (
      <div className="train-tracking">
        <div className="loading">Tracking train...</div>
      </div>
    );
  }

  if (!trainData) {
    return (
      <div className="train-tracking">
        <div className="error">Unable to track train</div>
      </div>
    );
  }

  const effectiveNextStation = directionAwareNextStation || trainData.NextStation || trainData.CurrentStation;
  const mapCenter = [
    (trainData.CurrentStation.Latitude + effectiveNextStation.Latitude) / 2,
    (trainData.CurrentStation.Longitude + effectiveNextStation.Longitude) / 2
  ];

  const getDelayStatus = (delay) => {
    if (delay <= 5) return { class: 'badge-success', text: 'On Time' };
    if (delay <= 15) return { class: 'badge-warning', text: `${delay} min delay` };
    return { class: 'badge-danger', text: `${delay} min delay` };
  };

  const delayStatus = getDelayStatus(trainData.PredictedDelay);

  return (
    <div className="train-tracking">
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
        {/* Search Form */}
        {showSearch && (
          <div className="search-train-container">
            <div className="search-train-card">
              <h2>🔍 Track Your Train</h2>
              <p className="search-subtitle">Enter train details to track in real-time</p>
              
              <form onSubmit={handleSearch} className="search-form">
                <div className="form-group">
                  <label htmlFor="trainId">Train ID *</label>
                  <input
                    type="text"
                    id="trainId"
                    name="trainId"
                    value={searchForm.trainId}
                    onChange={handleSearchChange}
                    placeholder="e.g., TR001"
                    list="trainList"
                    required
                  />
                  <datalist id="trainList">
                    {trains.map(train => (
                      <option key={train.TrainID} value={train.TrainID}>
                        {train.TrainName}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label htmlFor="source">Source Station (Optional)</label>
                  <select
                    id="source"
                    name="source"
                    value={searchForm.source}
                    onChange={handleSearchChange}
                  >
                    <option value="">Select Source Station</option>
                    {stations.map(station => (
                      <option key={station.StationID} value={station.StationID}>
                        {station.StationName} ({station.City})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="destination">Destination Station (Optional)</label>
                  <select
                    id="destination"
                    name="destination"
                    value={searchForm.destination}
                    onChange={handleSearchChange}
                  >
                    <option value="">Select Destination Station</option>
                    {stations.map(station => (
                      <option key={station.StationID} value={station.StationID}>
                        {station.StationName} ({station.City})
                      </option>
                    ))}
                  </select>
                </div>

                <button type="submit" className="search-btn" disabled={searching}>
                  {searching ? 'Tracking...' : '🚂 Track Train'}
                </button>
              </form>

              <div className="quick-access">
                <h3>Quick Track Popular Trains</h3>
                <div className="quick-trains">
                  {trains.slice(0, 6).map(train => (
                    <button
                      key={train.TrainID}
                      className="quick-train-btn"
                      onClick={() => handleQuickTrack(train.TrainID)}
                    >
                      <div className="train-id">{train.TrainID}</div>
                      <div className="train-name">{train.TrainName}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Train Tracking Data */}
        {!showSearch && trainData && (
          <>
            <div className="tracking-header">
              <div className="header-top">
                <button className="back-btn" onClick={() => setShowSearch(true)}>
                  ← Back to Search
                </button>
                <div className="train-info">
                  <h2>{trainData.TrainID}</h2>
                  <span className={`badge ${delayStatus.class}`}>{delayStatus.text}</span>
                </div>
              </div>
              <NotificationSettings 
                trainId={trainId} 
                trainName={trainData.TrainID || 'Train'}
                predictedDelay={trainData.PredictedDelay}
              />
            </div>

            <div className="tracking-grid">
              <div className="map-container">
                <div className="map-leaflet-wrap">
                  <MapContainer center={mapCenter} zoom={6} style={{ height: '500px', width: '100%' }}>
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    />
                    {/* Route line */}
                    {displayedRoute.length > 0 && (
                      <Polyline
                        positions={displayedRoute.map(station => [station.Latitude, station.Longitude])}
                        color="#667eea"
                        weight={4}
                        opacity={0.8}
                        dashArray="10, 10"
                      />
                    )}
                    {/* All station markers */}
                    {displayedRoute.map((station, index) => (
                      <Marker 
                        key={index} 
                        position={[station.Latitude, station.Longitude]}
                        icon={createStationIcon(index === currentRouteIndex, currentRouteIndex !== -1 && index < currentRouteIndex)}
                      >
                        <Popup>
                          <div>
                            <strong>{station.StationName}</strong><br />
                            {station.City}<br />
                            <small>Arrival: {station.ArrivalTime}</small><br />
                            <small>Departure: {station.DepartureTime}</small>
                            {index === currentRouteIndex && <><br /><strong>📍 Current Location</strong></>}
                            {currentRouteIndex !== -1 && index < currentRouteIndex && <><br /><small>✓ Passed</small></>}
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                  </MapContainer>
                </div>
                <div className="map-delay-panel">
                  <h3>Predicted Delay</h3>
                  <div className="delay-display">
                    <div className={`delay-value ${trainData.PredictedDelay > 15 ? 'high' : trainData.PredictedDelay > 5 ? 'medium' : 'low'}`}>
                      {trainData.PredictedDelay.toFixed(0)} min
                    </div>
                    <p>AI-Powered Prediction</p>
                  </div>
                </div>
              </div>

              <div className="tracking-info">
                <div className="info-card">
                  <h3>Current Station</h3>
                  <div className="station-details">
                    <div className="detail-item">
                      <label>Station Name:</label>
                      <span>{trainData.CurrentStation.StationName}</span>
                    </div>
                    <div className="detail-item">
                      <label>City:</label>
                      <span>{trainData.CurrentStation.City}</span>
                    </div>
                    <div className="detail-item">
                      <label>Scheduled Arrival:</label>
                      <span>{trainData.CurrentStation.ScheduledArrival}</span>
                    </div>
                    <div className="detail-item">
                      <label>Scheduled Departure:</label>
                      <span>{trainData.CurrentStation.ScheduledDeparture}</span>
                    </div>
                  </div>
                </div>

                <div className="info-card">
                  <h3>Next Station</h3>
                  <div className="station-details">
                    <div className="detail-item">
                      <label>Station Name:</label>
                      <span>{effectiveNextStation.StationName}</span>
                    </div>
                    <div className="detail-item">
                      <label>City:</label>
                      <span>{effectiveNextStation.City}</span>
                    </div>
                  </div>
                </div>

                <div className="info-card">
                  <h3>Journey Progress</h3>
                  <div className="progress-bar">
                    <div 
                      className="progress-fill" 
                      style={{ width: `${trainData.Progress}%` }}
                    ></div>
                  </div>
                  <p className="progress-text">{trainData.Progress.toFixed(1)}% Complete</p>
                </div>
              </div>
            </div>

            <div className="route-timeline-container">
              <h2>🚉 Train Route</h2>
              <div className="route-timeline">
                {displayedRoute.map((station, index) => (
                  <div key={index} className="route-station">
                    <div className={`station-dot ${currentRouteIndex !== -1 && index < currentRouteIndex ? 'passed' : index === currentRouteIndex ? 'current' : 'upcoming'}`}></div>
                    <div className="station-name">{station.StationName}</div>
                    <div className="station-time">{station.DepartureTime || station.ArrivalTime}</div>
                    <div className={`station-label ${currentRouteIndex !== -1 && index < currentRouteIndex ? 'passed' : index === currentRouteIndex ? 'current' : 'upcoming'}`}>
                      {currentRouteIndex !== -1 && index < currentRouteIndex ? '✓ Passed' : index === currentRouteIndex ? '📍 Current' : `Stop ${index + 1}`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default TrainTracking;
