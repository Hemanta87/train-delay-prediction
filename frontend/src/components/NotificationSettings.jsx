import React, { useState, useEffect } from 'react';
import { useNotifications } from '../context/NotificationContext';
import './NotificationSettings.css';

const NotificationSettings = ({ trainId, trainName, predictedDelay }) => {
  const {
    subscribeToTrain,
    unsubscribeFromTrain,
    isSubscribed,
    getSubscriptionThreshold,
    subscriptions,
    userEmail,
    saveUserEmail
  } = useNotifications();

  const [subscribed, setSubscribed] = useState(false);
  const [threshold, setThreshold] = useState(15);
  const [showSettings, setShowSettings] = useState(false);
  const [emailInput, setEmailInput] = useState('');

  useEffect(() => {
    console.log('📧 NotificationSettings loaded:');
    console.log('  - Train ID:', trainId);
    console.log('  - Train Name:', trainName);
    console.log('  - Predicted Delay:', predictedDelay, typeof predictedDelay);
    console.log('  - Threshold:', threshold);
    console.log('  - User Email:', userEmail);
    
    if (trainId) {
      setSubscribed(isSubscribed(trainId));
      const currentThreshold = getSubscriptionThreshold(trainId);
      if (currentThreshold) {
        setThreshold(currentThreshold);
      }
    }
  }, [trainId, isSubscribed, getSubscriptionThreshold]);

  const handleSubscribe = () => {
    console.log(`📊 predictedDelay value: ${predictedDelay}`);
    console.log(`📊 threshold value: ${threshold}`);
    
    // Subscribe to train
    subscribeToTrain(trainId, threshold);
    setSubscribed(true);
    console.log(`✅ Subscribed to ${trainName} with ${threshold}min threshold. Email notifications enabled!`);
    
    // Trigger notification check immediately if delay >= threshold
    if (predictedDelay && predictedDelay >= threshold) {
      console.log(`🔔 Predicted delay (${predictedDelay}min) >= threshold (${threshold}min) - Sending email notification...`);
      triggerNotificationCheck();
    } else if (predictedDelay) {
      console.log(`⏸️ Predicted delay (${predictedDelay}min) < threshold (${threshold}min) - No email sent`);
    }
  };

  const handleSaveEmail = async () => {
    if (!emailInput.trim()) {
      alert('Please enter an email address.');
      return;
    }
    const ok = await saveUserEmail(emailInput);
    if (ok) {
      alert('✅ Email saved. Now subscribe to get email alerts.');
      setEmailInput('');
    } else {
      alert('❌ Could not save email. Please try again.');
    }
  };

  const triggerNotificationCheck = async () => {
    try {
      // Use the ACTUAL predicted delay from search results
      const delayToCheck = predictedDelay || 16;
      
      console.log(`🔔 Preparing to trigger notification check...`);
      console.log(`   - Train: ${trainName} (${trainId})`);
      console.log(`   - Predicted Delay: ${predictedDelay}`);
      console.log(`   - Using Delay: ${delayToCheck}`);
      console.log(`   - Threshold: ${threshold}`);
      
      const requestBody = {
        train_id: trainId,
        train_name: trainName,
        delay: delayToCheck
      };
      
      console.log(`📦 Request body:`, requestBody);
      
      const response = await fetch('http://localhost:5000/api/trigger-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });
      
      const data = await response.json();
      console.log('📥 Response from backend:', data);
      
      if (data.success) {
        if (delayToCheck >= threshold) {
          console.log(`✅ Delay (${delayToCheck}min) >= Threshold (${threshold}min) - Email should be sent!`);
        } else {
          console.log(`⏸️ Delay (${delayToCheck}min) < Threshold (${threshold}min) - No email sent`);
        }
      }
    } catch (error) {
      console.error('❌ Error triggering notification:', error);
    }
  };

  const handleUnsubscribe = () => {
    unsubscribeFromTrain(trainId);
    setSubscribed(false);
  };

  const handleTestEmail = async () => {
    try {
      if (!userEmail) {
        alert('❌ No email found for this user. Please log in with a registered account email first.');
        return;
      }

      console.log('📧 Testing email configuration...');
      const response = await fetch('http://localhost:5000/api/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          train_name: trainName || 'Test Train',
          train_id: trainId || 'TEST001',
          delay: 0  // Just test email, not a real delay notification
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        alert('✅ Email test successful! Check your inbox.\n\nThis was just a test. Real delay notifications will be sent automatically when you subscribe.');
        console.log('Email test successful:', data.message);
      } else {
        alert(`❌ Failed to send email: ${data.error || 'Unknown error'}`);
        console.error('Email failed:', data.error);
      }
    } catch (error) {
      alert('❌ Error sending test email. Make sure backend is running.');
      console.error('Error:', error);
    }
  };

  const handleThresholdChange = (e) => {
    const newThreshold = parseInt(e.target.value);
    setThreshold(newThreshold);
    if (subscribed) {
      subscribeToTrain(trainId, newThreshold);
    }
  };

  if (!trainId) return null;

  return (
    <div className="notification-settings">
      <button 
        className="settings-toggle"
        onClick={() => setShowSettings(!showSettings)}
      >
        {subscribed ? '🔔 Subscribed' : '🔕 Subscribe'}
      </button>

      {showSettings && (
        <div className="settings-panel">
          <h4>Notification Settings</h4>

          {!userEmail && (
            <div className="setting-item" style={{ marginBottom: '12px' }}>
              <label>Email for alerts:</label>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid #ddd' }}
                />
                <button
                  onClick={handleSaveEmail}
                  style={{ padding: '8px 12px', borderRadius: '6px', border: 'none', background: '#667eea', color: 'white', cursor: 'pointer' }}
                >
                  Save
                </button>
              </div>
              <p style={{ fontSize: '12px', color: '#666', marginTop: '6px' }}>
                Email is required for SMTP alerts. In-app notifications still work without it.
              </p>
            </div>
          )}
          
          {subscribed ? (
            <>
              <div className="setting-item">
                <label>Notify when delay exceeds:</label>
                <div className="threshold-control">
                  <input
                    type="range"
                    min="5"
                    max="120"
                    value={threshold}
                    onChange={handleThresholdChange}
                  />
                  <span className="threshold-value">{threshold} minutes</span>
                </div>
              </div>

              <div className="setting-item">
                <label>Status:</label>
                <span className="status-badge active">Active</span>
              </div>

              <button className="unsubscribe-btn" onClick={handleUnsubscribe}>
                Unsubscribe from {trainName}
              </button>
              
              <button className="test-email-btn" onClick={handleTestEmail} style={{
                marginTop: '10px',
                padding: '8px 16px',
                background: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '5px',
                cursor: 'pointer',
                width: '100%'
              }}>
                📧 Test Email Now
              </button>
            </>
          ) : (
            <>
              <p className="subscribe-desc">
                Get notified when <strong>{trainName}</strong> is delayed
              </p>

              <div className="setting-item">
                <label>Notify when delay exceeds:</label>
                <div className="threshold-control">
                  <input
                    type="range"
                    min="5"
                    max="120"
                    value={threshold}
                    onChange={handleThresholdChange}
                  />
                  <span className="threshold-value">{threshold} minutes</span>
                </div>
              </div>

              <button className="subscribe-btn" onClick={handleSubscribe}>
                Subscribe to Notifications
              </button>
              
              {userEmail && (
                <p className="email-hint" style={{ fontSize: '12px', color: '#666', marginTop: '10px', textAlign: 'center' }}>
                  📧 Notifications will be sent to: <strong>{userEmail}</strong>
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationSettings;
