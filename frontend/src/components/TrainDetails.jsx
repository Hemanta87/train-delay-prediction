import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { getTrainRoute, getStations } from '../services/api';
import './TrainDetails.css';

function TrainDetails() {
  const { trainId } = useParams();
  const location = useLocation();
  const [route, setRoute] = useState([]);
  const [stations, setStations] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [trainId]);

  const fetchData = async () => {
    try {
      const [routeData, stationData] = await Promise.all([
        getTrainRoute(trainId),
        getStations()
      ]);

      setRoute(routeData);
      
      const stationMap = {};
      stationData.forEach(station => {
        stationMap[station.StationID] = station;
      });
      setStations(stationMap);
    } catch (error) {
      console.error('Error fetching train details:', error);
    } finally {
      setLoading(false);
    }
  };

  const queryParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const sourceStationId = queryParams.get('source');
  const destinationStationId = queryParams.get('destination');

  const displayedRoute = useMemo(() => {
    if (route.length === 0) return route;
    if (!sourceStationId || !destinationStationId) return route;

    const sourceIndex = route.findIndex(stop => stop.StationSequence === sourceStationId);
    const destinationIndex = route.findIndex(stop => stop.StationSequence === destinationStationId);

    // If source/destination do not belong to this route, fall back safely.
    if (sourceIndex === -1 || destinationIndex === -1) return route;

    if (sourceIndex <= destinationIndex) {
      return route.slice(sourceIndex, destinationIndex + 1);
    }

    return route.slice(destinationIndex, sourceIndex + 1).reverse();
  }, [route, sourceStationId, destinationStationId]);

  if (loading) {
    return (
      <div className="train-details">
        <div className="loading">Loading train details...</div>
      </div>
    );
  }

  if (route.length === 0) {
    return (
      <div className="train-details">
        <div className="error">Train not found</div>
      </div>
    );
  }

  return (
    <div className="train-details">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <button onClick={() => { localStorage.removeItem('user'); window.location.href = '/'; }} className="logout-btn">Logout</button>
        </div>
      </nav>

      <div className="container">
        <div className="details-header">
          <h1>📊 Train Details</h1>
          <div className="train-info">
            <h2>{displayedRoute[0]?.TrainName || route[0]?.TrainName || trainId}</h2>
            <p className="train-type">{displayedRoute[0]?.TrainType || route[0]?.TrainType}</p>
          </div>
        </div>

        <div className="route-timeline">
          {displayedRoute.map((stop, index) => {
            const station = stations[stop.StationSequence] || {};
            const isFirst = index === 0;
            const isLast = index === displayedRoute.length - 1;

            return (
              <div key={index} className="timeline-item">
                <div className={`timeline-marker ${isFirst ? 'start' : isLast ? 'end' : ''}`}>
                  <div className="marker-dot"></div>
                  {!isLast && <div className="marker-line"></div>}
                </div>

                <div className="timeline-content">
                  <div className="station-info">
                    <h3>{station.StationName || stop.StationSequence}</h3>
                    <p className="station-city">{station.City}</p>
                  </div>

                  <div className="schedule-info">
                    <div className="time-block">
                      <label>Arrival:</label>
                      <span>{stop.ArrivalTime}</span>
                    </div>
                    <div className="time-block">
                      <label>Departure:</label>
                      <span>{stop.DepartureTime}</span>
                    </div>
                    <div className="time-block">
                      <label>Distance:</label>
                      <span>{stop.Distance} km</span>
                    </div>
                    <div className="time-block">
                      <label>Halt Time:</label>
                      <span>{isFirst || isLast ? '-' : `${stop.HaltTime} min`}</span>
                    </div>
                  </div>

                  <div className="station-actions">
                    <Link to={`/track/${trainId}`} className="btn btn-primary">
                      Track Train
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="summary-card">
          <h3>Route Summary</h3>
          <div className="summary-grid">
            <div className="summary-item">
              <label>Total Stops:</label>
              <span>{displayedRoute.length}</span>
            </div>
            <div className="summary-item">
              <label>Total Distance:</label>
              <span>{Math.abs((displayedRoute[displayedRoute.length - 1]?.Distance || 0) - (displayedRoute[0]?.Distance || 0))} km</span>
            </div>
            <div className="summary-item">
              <label>Start Station:</label>
              <span>{stations[displayedRoute[0]?.StationSequence]?.StationName || displayedRoute[0]?.StationSequence}</span>
            </div>
            <div className="summary-item">
              <label>End Station:</label>
              <span>{stations[displayedRoute[displayedRoute.length - 1]?.StationSequence]?.StationName || displayedRoute[displayedRoute.length - 1]?.StationSequence}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TrainDetails;
