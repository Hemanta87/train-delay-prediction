import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';

const NotificationContext = createContext(null);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children, userId }) => {
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const [subscriptions, setSubscriptions] = useState([]);
  const [userEmail, setUserEmail] = useState(null);

  // Load user email from localStorage
  useEffect(() => {
    if (!userId) return;
    
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    const user = users.find(u => u.username === userId);
    if (user && user.email) {
      setUserEmail(user.email);
      console.log('User email loaded:', user.email);
      
      // Register email with backend
      registerEmailWithBackend(userId, user.email);
    }
  }, [userId]);

  // Initialize socket connection
  useEffect(() => {
    if (!userId) return;

    const newSocket = io('http://localhost:5000', {
      transports: ['websocket', 'polling'],
      autoConnect: true
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
      setIsConnected(true);
      
      // Register user
      newSocket.emit('register_user', { user_id: userId });
    });

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
      setIsConnected(false);
    });

    // Listen for delay notifications
    newSocket.on('delay_notification', (notification) => {
      console.log('Delay notification received:', notification);
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      
      // Show browser notification if supported
      showBrowserNotification(notification);
    });

    // Listen for general notifications
    newSocket.on('general_notification', (notification) => {
      console.log('General notification received:', notification);
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      
      showBrowserNotification(notification);
    });

    // Listen for subscription status
    newSocket.on('subscription_status', (data) => {
      console.log('Subscription status:', data);
    });

    newSocket.on('subscriptions_list', (data) => {
      setSubscriptions(data.subscriptions || []);
    });

    setSocket(newSocket);

    // Cleanup on unmount
    return () => {
      newSocket.close();
    };
  }, [userId]);

  // Load notifications from API
  useEffect(() => {
    if (!userId) return;
    
    loadNotifications();
  }, [userId]);

  const loadNotifications = async () => {
    try {
      const response = await fetch(`http://localhost:5000/api/notifications/${userId}`);
      const data = await response.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch (error) {
      console.error('Error loading notifications:', error);
    }
  };

  const registerEmailWithBackend = async (userId, email) => {
    try {
      const response = await fetch(`http://localhost:5000/api/user/${userId}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      
      if (response.ok) {
        console.log('Email registered with backend:', email);
      }
    } catch (error) {
      console.error('Error registering email:', error);
    }
  };

  const saveUserEmail = useCallback(async (email) => {
    if (!userId || !email) return false;
    const normalized = String(email).trim();
    if (!normalized) return false;

    setUserEmail(normalized);

    // Persist in localStorage so it survives refreshes
    try {
      const users = JSON.parse(localStorage.getItem('users') || '[]');
      const idx = users.findIndex(u => u.username === userId);
      if (idx >= 0) {
        users[idx] = { ...users[idx], email: normalized };
      } else {
        users.push({ username: userId, email: normalized });
      }
      localStorage.setItem('users', JSON.stringify(users));
    } catch (e) {
      console.warn('Could not persist user email:', e);
    }

    await registerEmailWithBackend(userId, normalized);
    return true;
  }, [userId]);

  const showBrowserNotification = (notification) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(notification.train_name || notification.title || 'Train Update', {
        body: notification.message,
        icon: '/train-icon.png',
        tag: notification.id
      });
    }
  };

  const subscribeToTrain = useCallback((trainId, threshold = 15) => {
    if (socket && userId) {
      socket.emit('subscribe_train', {
        user_id: userId,
        train_id: trainId,
        threshold: threshold,
        email: userEmail // Include user email for notifications
      });
      
      // Update local subscriptions
      setSubscriptions(prev => {
        const existing = prev.find(s => s.train_id === trainId);
        if (existing) {
          return prev.map(s => s.train_id === trainId ? { ...s, threshold, active: true } : s);
        }
        return [...prev, { train_id: trainId, threshold, active: true }];
      });
      
      console.log(`Subscribed to train ${trainId} with threshold ${threshold}min. Email: ${userEmail}`);
    }
  }, [socket, userId, userEmail]);

  const unsubscribeFromTrain = useCallback((trainId) => {
    if (socket && userId) {
      socket.emit('unsubscribe_train', {
        user_id: userId,
        train_id: trainId
      });
      
      setSubscriptions(prev => prev.filter(s => s.train_id !== trainId));
    }
  }, [socket, userId]);

  const markAsRead = async (notificationId) => {
    try {
      await fetch(`http://localhost:5000/api/notifications/${userId}/mark-read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notification_id: notificationId })
      });
      
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch(`http://localhost:5000/api/notifications/${userId}/mark-all-read`, {
        method: 'POST'
      });
      
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
    }
  };

  const isSubscribed = useCallback((trainId) => {
    return subscriptions.some(s => s.train_id === trainId && s.active);
  }, [subscriptions]);

  const getSubscriptionThreshold = useCallback((trainId) => {
    const sub = subscriptions.find(s => s.train_id === trainId);
    return sub ? sub.threshold : null;
  }, [subscriptions]);

  const requestNotificationPermission = async () => {
    if ('Notification' in window) {
      const permission = await Notification.requestPermission();
      console.log('Notification permission:', permission);
      return permission === 'granted';
    }
    return false;
  };

  const value = {
    notifications,
    unreadCount,
    isConnected,
    subscriptions,
    userEmail,
    saveUserEmail,
    subscribeToTrain,
    unsubscribeFromTrain,
    markAsRead,
    markAllAsRead,
    isSubscribed,
    getSubscriptionThreshold,
    requestNotificationPermission,
    loadNotifications
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};
