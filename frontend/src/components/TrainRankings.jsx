import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getTrainRankings } from '../services/api';
import Notifications from './Notifications';
import './TrainRankings.css';

function TrainRankings() {
  const [rankings, setRankings] = useState([]);
  const [overallStats, setOverallStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchRankings();
  }, []);

  const fetchRankings = async () => {
    try {
      setFetchError(null);
      setLoading(true);
      const data = await getTrainRankings();
      const list = Array.isArray(data.rankings) ? data.rankings : [];
      setRankings(list);
      const stats = data.overall_stats || null;
      const total = stats?.total_trains ?? data.total_trains ?? list.length;
      setOverallStats(stats ? { ...stats, total_trains: total } : null);
    } catch (error) {
      console.error('Error fetching rankings:', error);
      setFetchError(
        error.response?.data?.error ||
          error.message ||
          'Could not load rankings. Is the backend running on port 5000?'
      );
      setRankings([]);
      setOverallStats(null);
    } finally {
      setLoading(false);
    }
  };

  const getFilteredRankings = () => {
    let filtered = rankings;
    if (filter === 'top') {
      filtered = rankings.filter((r) => r.PunctualityRate >= 70);
    } else if (filter === 'bottom') {
      filtered = rankings.filter((r) => r.PunctualityRate < 50);
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          String(r.TrainName ?? '').toLowerCase().includes(q) ||
          String(r.TrainID ?? '').toLowerCase().includes(q) ||
          String(r.TrainType ?? '').toLowerCase().includes(q)
      );
    }
    return filtered;
  };

  const performanceLabel = (score) => {
    if (score >= 80) return { cls: 'rg-pill rg-pill--ok', label: 'Excellent' };
    if (score >= 60) return { cls: 'rg-pill rg-pill--warn', label: 'Good' };
    if (score >= 40) return { cls: 'rg-pill rg-pill--mid', label: 'Fair' };
    return { cls: 'rg-pill rg-pill--bad', label: 'Poor' };
  };

  const trendLabel = (trend) => {
    if (trend === 'improving') return { cls: 'rg-pill rg-pill--trend-up', label: '📈 Improving' };
    if (trend === 'declining') return { cls: 'rg-pill rg-pill--trend-down', label: '📉 Declining' };
    return { cls: 'rg-pill rg-pill--trend-flat', label: '➡️ Stable' };
  };

  const rankMedal = (rank) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    window.location.href = '/';
  };

  if (loading) {
    return (
      <div className="rg-page">
        <nav className="navbar">
          <div className="navbar-brand">🚂 Rail Delay Prediction</div>
          <div className="navbar-menu">
            <Link to="/home">Train Search</Link>
            <Link to="/dashboard">Dashboard</Link>
            <Link to="/rankings">Rankings</Link>
            <Notifications />
            <button type="button" onClick={handleLogout} className="logout-btn">
              Logout
            </button>
          </div>
        </nav>
        <div className="rg-loading">
          <div className="rg-spinner" aria-hidden />
          <p>Loading rankings…</p>
        </div>
      </div>
    );
  }

  const filtered = getFilteredRankings();

  return (
    <div className="rg-page">
      <nav className="navbar">
        <div className="navbar-brand">🚂 Rail Delay Prediction</div>
        <div className="navbar-menu">
          <Link to="/home">Train Search</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/rankings" className="active">
            Rankings
          </Link>
          <Notifications />
          <button type="button" onClick={handleLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </nav>

      <main className="rg-main container">
        <header className="rg-head">
          <h1 className="rg-title">Train performance rankings</h1>
          <p className="rg-sub">Punctuality and delay history from your dataset</p>
        </header>

        {fetchError && (
          <div className="rg-alert" role="alert">
            <p>{fetchError}</p>
            <button type="button" className="rg-btn rg-btn--primary" onClick={fetchRankings}>
              Retry
            </button>
          </div>
        )}

        {overallStats && !fetchError && (
          <section className="rg-kpis" aria-label="Summary">
            <div className="rg-kpi">
              <span className="rg-kpi__v">{overallStats.total_trains}</span>
              <span className="rg-kpi__l">Total trains</span>
            </div>
            <div className="rg-kpi">
              <span className="rg-kpi__v">{overallStats.avg_punctuality}%</span>
              <span className="rg-kpi__l">Avg punctuality</span>
            </div>
            <div className="rg-kpi">
              <span className="rg-kpi__v">{overallStats.avg_delay} min</span>
              <span className="rg-kpi__l">Avg delay</span>
            </div>
            <div className="rg-kpi rg-kpi--featured">
              <span className="rg-kpi__l">Most punctual</span>
              <span className="rg-kpi__name">{overallStats.most_punctual ?? '—'}</span>
            </div>
          </section>
        )}

        <section className="rg-toolbar" aria-label="Filters">
          <div className="rg-filters">
            <button
              type="button"
              className={filter === 'all' ? 'rg-chip rg-chip--on' : 'rg-chip'}
              onClick={() => setFilter('all')}
            >
              All trains
            </button>
            <button
              type="button"
              className={filter === 'top' ? 'rg-chip rg-chip--on' : 'rg-chip'}
              onClick={() => setFilter('top')}
            >
              Top performers
            </button>
            <button
              type="button"
              className={filter === 'bottom' ? 'rg-chip rg-chip--on' : 'rg-chip'}
              onClick={() => setFilter('bottom')}
            >
              Needs improvement
            </button>
          </div>
          <label className="rg-search-label">
            <span className="rg-sr-only">Search trains</span>
            <input
              type="search"
              className="rg-search"
              placeholder="Search name, ID, or type…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </label>
        </section>

        <section className="rg-body" aria-label="Rankings list">
          {!fetchError && filtered.length === 0 ? (
            <div className="rg-empty">
              <p>
                {rankings.length === 0
                  ? 'No ranking data yet — trains need delay history in the dataset.'
                  : 'No trains match your filters or search.'}
              </p>
            </div>
          ) : fetchError ? null : (
            <ul className="rg-ul">
              {filtered.map((train) => {
                const perf = performanceLabel(train.PerformanceScore);
                const tr = trendLabel(train.Trend);
                return (
                  <li key={train.TrainID} className="rg-li">
                    <div className="rg-li-top">
                      <div className="rg-rank" aria-label={`Rank ${train.Rank}`}>
                        {rankMedal(train.Rank)}
                      </div>
                      <div className="rg-train">
                        <h2 className="rg-train-name">{train.TrainName}</h2>
                        <p className="rg-train-meta">
                          {train.TrainID} · {train.TrainType}
                        </p>
                        <p className="rg-train-route">
                          {train.Source} → {train.Destination}
                        </p>
                      </div>
                      <div className="rg-tags">
                        <span className={perf.cls}>{perf.label}</span>
                        <span className={tr.cls}>{tr.label}</span>
                      </div>
                    </div>
                    <dl className="rg-dl">
                      <div className="rg-dl-row">
                        <dt>Punctuality</dt>
                        <dd>{train.PunctualityRate}%</dd>
                      </div>
                      <div className="rg-dl-row">
                        <dt>Score</dt>
                        <dd>{train.PerformanceScore} / 100</dd>
                      </div>
                      <div className="rg-dl-row">
                        <dt>Avg delay</dt>
                        <dd>{train.AverageDelay} min</dd>
                      </div>
                      <div className="rg-dl-row">
                        <dt>On-time trips</dt>
                        <dd>
                          {train.OnTimeTrips} / {train.TotalTrips}
                        </dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

export default TrainRankings;
