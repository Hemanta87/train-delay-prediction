from flask_socketio import SocketIO, emit, join_room, leave_room
from flask import request
from datetime import datetime
import json
import threading
import time
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import os
from dotenv import load_dotenv
from pathlib import Path

# Load environment variables from backend/.env reliably (regardless of cwd)
_dotenv_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=_dotenv_path)

# Initialize SocketIO
socketio = SocketIO(cors_allowed_origins="*", async_mode='eventlet')

# Email configuration
EMAIL_CONFIG = {
    'smtp_server': os.getenv('SMTP_SERVER', 'smtp.gmail.com').strip(),
    'smtp_port': int(os.getenv('SMTP_PORT', '587')),
    'sender_email': os.getenv('SENDER_EMAIL', 'your-email@gmail.com').strip(),
    # Some users paste Gmail app passwords with spaces; normalize them safely.
    'sender_password': os.getenv('SENDER_PASSWORD', 'your-app-password').replace(' ', '').strip(),
    'use_tls': True
}

# Store active connections and subscriptions
active_users = {}
user_subscriptions = {}
notification_history = {}

def send_email_notification(to_email, train_name, train_id, delay, message):
    """Send email notification for train delay"""
    try:
        if not to_email:
            print("Failed to send email: recipient email is missing")
            return False

        if not EMAIL_CONFIG['sender_email'] or not EMAIL_CONFIG['sender_password']:
            print("Failed to send email: SMTP sender credentials are not configured")
            return False

        # Create message
        msg = MIMEMultipart('alternative')
        msg['From'] = EMAIL_CONFIG['sender_email']
        msg['To'] = to_email
        msg['Subject'] = f"🚂 Train Delay Alert: {train_name}"
        
        # Plain text version
        text_content = f"""
Train Delay Notification
========================

{message}

Train Details:
- Train Name: {train_name}
- Train ID: {train_id}
- Current Delay: {delay} minutes
- Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

Please check the app for real-time updates and alternative transport options.

Thank you,
Rail Delay Prediction System
        """
        
        # HTML version
        html_content = f"""
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .header {{ background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; border-radius: 10px 10px 0 0; }}
        .content {{ background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }}
        .alert-box {{ background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin: 20px 0; border-radius: 5px; }}
        .delay-badge {{ display: inline-block; background: #dc3545; color: white; padding: 10px 20px; border-radius: 25px; font-size: 24px; font-weight: bold; margin: 10px 0; }}
        .details {{ background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }}
        .details table {{ width: 100%; border-collapse: collapse; }}
        .details td {{ padding: 10px; border-bottom: 1px solid #ddd; }}
        .details td:first-child {{ font-weight: bold; color: #667eea; width: 40%; }}
        .footer {{ text-align: center; margin-top: 20px; color: #666; font-size: 12px; }}
        .button {{ display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 10px 5px; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🚂 Train Delay Alert</h1>
        </div>
        <div class="content">
            <div class="alert-box">
                <h2 style="margin-top: 0; color: #856404;">⚠️ Delay Notification</h2>
                <p style="font-size: 16px; margin: 10px 0;">{message}</p>
            </div>
            
            <div style="text-align: center;">
                <div class="delay-badge">{delay} min</div>
            </div>
            
            <div class="details">
                <h3 style="color: #667eea; margin-top: 0;">Train Details</h3>
                <table>
                    <tr>
                        <td>Train Name</td>
                        <td>{train_name}</td>
                    </tr>
                    <tr>
                        <td>Train ID</td>
                        <td>{train_id}</td>
                    </tr>
                    <tr>
                        <td>Current Delay</td>
                        <td style="color: #dc3545; font-weight: bold;">{delay} minutes</td>
                    </tr>
                    <tr>
                        <td>Notification Time</td>
                        <td>{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}</td>
                    </tr>
                </table>
            </div>
            
            <div class="footer">
                <p>This is an automated notification from Rail Delay Prediction System.</p>
            </div>
        </div>
    </div>
</body>
</html>
        """
        
        # Attach both versions
        part1 = MIMEText(text_content, 'plain')
        part2 = MIMEText(html_content, 'html')
        msg.attach(part1)
        msg.attach(part2)
        
        # Send email
        if EMAIL_CONFIG['use_tls']:
            server = smtplib.SMTP(EMAIL_CONFIG['smtp_server'], EMAIL_CONFIG['smtp_port'])
            server.starttls()
        else:
            server = smtplib.SMTP(EMAIL_CONFIG['smtp_server'], EMAIL_CONFIG['smtp_port'])
        
        server.login(EMAIL_CONFIG['sender_email'], EMAIL_CONFIG['sender_password'])
        text = msg.as_string()
        server.sendmail(EMAIL_CONFIG['sender_email'], to_email, text)
        server.quit()
        
        print(f"Email sent to {to_email}: {message}")
        return True
        
    except Exception as e:
        print(f"Failed to send email to {to_email}: {e}")
        return False

def init_socketio(app):
    """Initialize SocketIO with Flask app"""
    socketio.init_app(app)
    return socketio

@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    print(f"Client connected: {request.sid}")
    emit('connection_status', {'status': 'connected', 'message': 'Connected to notification service'})

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    print(f"Client disconnected: {request.sid}")
    # Remove user from active users
    for user_id, sid in list(active_users.items()):
        if sid == request.sid:
            del active_users[user_id]
            break

@socketio.on('register_user')
def handle_register_user(data):
    """Register user for notifications"""
    user_id = data.get('user_id')
    if user_id:
        active_users[user_id] = request.sid
        print(f"User registered: {user_id}")
        emit('registration_status', {'status': 'success', 'user_id': user_id})

@socketio.on('subscribe_train')
def handle_subscribe_train(data):
    """Subscribe to train delay notifications"""
    user_id = data.get('user_id')
    train_id = data.get('train_id')
    threshold = data.get('threshold', 15)  # Default threshold: 15 minutes
    user_email = data.get('email')  # Get user email
    
    if user_id and train_id:
        if user_id not in user_subscriptions:
            user_subscriptions[user_id] = []
        
        # Remove existing subscription for this train if any
        user_subscriptions[user_id] = [
            s for s in user_subscriptions[user_id] 
            if s.get('type') != 'train' or s.get('train_id') != train_id
        ]
        
        # Add new train subscription
        user_subscriptions[user_id].append({
            'type': 'train',
            'train_id': train_id,
            'threshold': threshold,
            'active': True,
            'subscribed_at': datetime.now().isoformat()
        })
        
        # Store email if provided
        if user_email:
            # Remove existing email subscription if any
            user_subscriptions[user_id] = [
                s for s in user_subscriptions[user_id] 
                if s.get('type') != 'email'
            ]
            user_subscriptions[user_id].append({
                'type': 'email',
                'email': user_email,
                'active': True
            })
            print(f"✅ Email stored for user {user_id}: {user_email}")
        
        print(f"✅ User {user_id} subscribed to train {train_id} (threshold: {threshold} mins)")
        print(f"📧 User email: {user_email}")
        print(f"📊 Current subscriptions: {user_subscriptions}")
        
        emit('subscription_status', {
            'status': 'success',
            'train_id': train_id,
            'threshold': threshold
        })

@socketio.on('unsubscribe_train')
def handle_unsubscribe_train(data):
    """Unsubscribe from train notifications"""
    user_id = data.get('user_id')
    train_id = data.get('train_id')
    
    if user_id and train_id and user_id in user_subscriptions:
        user_subscriptions[user_id] = [
            s for s in user_subscriptions[user_id] 
            if s['train_id'] != train_id
        ]
        print(f"User {user_id} unsubscribed from train {train_id}")
        emit('unsubscription_status', {
            'status': 'success',
            'train_id': train_id
        })

@socketio.on('get_subscriptions')
def handle_get_subscriptions(data):
    """Get user's subscriptions"""
    user_id = data.get('user_id')
    if user_id and user_id in user_subscriptions:
        emit('subscriptions_list', {
            'subscriptions': user_subscriptions[user_id]
        })
    else:
        emit('subscriptions_list', {'subscriptions': []})

def send_delay_notification(user_id, train_id, train_name, delay, message, user_email=None):
    """Send delay notification to specific user via WebSocket and Email"""
    notification = {
        'id': f"notif_{int(time.time())}",
        'train_id': train_id,
        'train_name': train_name,
        'delay': delay,
        'message': message,
        'timestamp': datetime.now().isoformat(),
        'read': False,
        'type': 'delay_alert'
    }
    
    # Store in notification history
    if user_id not in notification_history:
        notification_history[user_id] = []
    notification_history[user_id].insert(0, notification)
    
    # Keep only last 50 notifications
    notification_history[user_id] = notification_history[user_id][:50]
    
    # Send via WebSocket
    if user_id in active_users:
        try:
            socketio.emit('delay_notification', notification, room=active_users[user_id])
            print(f"WebSocket notification sent to user {user_id}: {message}")
        except Exception as e:
            print(f"WebSocket send failed for user {user_id}: {e}")
    
    # Send via Email if email is provided
    if user_email:
        send_email_notification(user_email, train_name, train_id, delay, message)

def check_and_notify_delays(train_id, delay_data, user_emails=None):
    """Check delays and notify subscribed users via WebSocket and Email"""
    train_name = delay_data.get('train_name', train_id)
    current_delay = delay_data.get('delay', 0)
    
    print(f"\n=== CHECKING DELAY NOTIFICATIONS ===")
    print(f"Train: {train_name} ({train_id})")
    print(f"Current Delay: {current_delay} minutes")
    print(f"Total subscribers: {len(user_subscriptions)}")
    
    # Check all users subscribed to this train
    for user_id, subscriptions in user_subscriptions.items():
        # Find train subscription for this user
        train_sub = None
        user_email = None
        
        for sub in subscriptions:
            if sub.get('type') == 'train' and sub.get('train_id') == train_id and sub.get('active'):
                train_sub = sub
            elif sub.get('type') == 'email' and sub.get('active'):
                user_email = sub.get('email')
        
        # If user is subscribed to this train
        if train_sub:
            threshold = train_sub['threshold']
            
            # If delay exceeds threshold, send notification
            if current_delay >= threshold:
                message = f"⚠️ {train_name} is delayed by {current_delay} minutes!"
                
                print(f"✅ Notifying user {user_id} (threshold: {threshold}min, email: {user_email})")
                
                send_delay_notification(
                    user_id, 
                    train_id, 
                    train_name, 
                    current_delay, 
                    message,
                    user_email=user_email
                )
            else:
                print(f"⏸️ User {user_id} threshold not exceeded ({current_delay} < {threshold})")

def send_general_notification(user_id, title, message, notification_type='info'):
    """Send general notification to user"""
    if user_id in active_users:
        notification = {
            'id': f"notif_{int(time.time())}",
            'title': title,
            'message': message,
            'timestamp': datetime.now().isoformat(),
            'read': False,
            'type': notification_type
        }
        
        if user_id not in notification_history:
            notification_history[user_id] = []
        notification_history[user_id].insert(0, notification)
        notification_history[user_id] = notification_history[user_id][:50]
        
        socketio.emit('general_notification', notification, room=active_users[user_id])
