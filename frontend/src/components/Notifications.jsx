import React, { useState } from 'react';
import { useNotifications } from '../context/NotificationContext';
import './Notifications.css';

const Notifications = () => {
  const {
    notifications,
    unreadCount,
    isConnected,
    markAsRead,
    markAllAsRead,
    requestNotificationPermission
  } = useNotifications();

  const [showDropdown, setShowDropdown] = useState(false);

  const handleBellClick = async () => {
    setShowDropdown(!showDropdown);
    
    // Request browser notification permission on first click
    if (notifications.length === 0) {
      await requestNotificationPermission();
    }
  };

  const handleNotificationClick = async (notification) => {
    if (!notification.read) {
      await markAsRead(notification.id);
    }
  };

  const handleMarkAllRead = async (e) => {
    e.stopPropagation();
    await markAllAsRead();
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toLocaleDateString();
  };

  const getNotificationIcon = (type, delay) => {
    if (type === 'delay_alert') {
      if (delay >= 60) return '🔴';
      if (delay >= 30) return '🟠';
      return '🟡';
    }
    return 'ℹ️';
  };

  return (
    <div className="notification-container">
      <button 
        className={`notification-bell ${unreadCount > 0 ? 'has-unread' : ''} ${!isConnected ? 'disconnected' : ''}`}
        onClick={handleBellClick}
        title={isConnected ? 'Notifications' : 'Connecting...'}
      >
        <span className="bell-icon">🔔</span>
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <div className="notification-dropdown">
          <div className="notification-header">
            <h3>Notifications</h3>
            {unreadCount > 0 && (
              <button className="mark-all-read" onClick={handleMarkAllRead}>
                Mark all read
              </button>
            )}
          </div>

          <div className="notification-list">
            {notifications.length === 0 ? (
              <div className="no-notifications">
                <div className="empty-icon">🔕</div>
                <p>No notifications yet</p>
                <small>Subscribe to trains to get delay alerts</small>
              </div>
            ) : (
              notifications.slice(0, 20).map((notification) => (
                <div
                  key={notification.id}
                  className={`notification-item ${notification.read ? 'read' : 'unread'}`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="notification-icon">
                    {getNotificationIcon(notification.type, notification.delay)}
                  </div>
                  <div className="notification-content">
                    <div className="notification-message">
                      {notification.message || notification.title}
                    </div>
                    <div className="notification-time">
                      {formatTime(notification.timestamp)}
                    </div>
                  </div>
                  {!notification.read && <div className="unread-dot" />}
                </div>
              ))
            )}
          </div>

          {notifications.length > 20 && (
            <div className="notification-footer">
              Showing 20 of {notifications.length} notifications
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Notifications;
