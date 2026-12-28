from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import pandas as pd
import pickle
import os
from datetime import datetime
import math
from notification_service import socketio, init_socketio, check_and_notify_delays, send_general_notification

app = Flask(__name__)
CORS(app)

# Initialize SocketIO
init_socketio(app)

# Load ML model and encoders
model = None
label_encoders = {}

# Load data
stations_df = None
trains_df = None
routes_df = None
delay_history_df = None

def load_model():
    global model, label_encoders
    try:
        with open('ml_model/models/delay_model.pkl', 'rb') as f:
            model = pickle.load(f)
        with open('ml_model/models/label_encoders.pkl', 'rb') as f:
            label_encoders = pickle.load(f)
        print("ML Model loaded successfully")
    except Exception as e:
        print(f"Error loading model: {e}")

def load_data():
    global stations_df, trains_df, routes_df, delay_history_df
    try:
        stations_df = pd.read_csv('data/stations.csv')
        trains_df = pd.read_csv('data/train_schedules.csv')
        routes_df = pd.read_csv('data/routes.csv')
        delay_history_df = pd.read_csv('data/delay_history.csv')
        print("Data loaded successfully")
    except Exception as e:
        print(f"Error loading data: {e}")

def haversine_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two coordinates"""
    R = 6371  # Earth's radius in km
    
    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)
    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)
    
    a = math.sin(delta_lat/2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(delta_lon/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

def predict_delay_for_train(train_id, station_id, weather, temperature, day_of_week, is_holiday, season):
    """Predict delay for a specific train at a station"""
    if model is None:
        return 0
    
    try:
        # Get train info
        train_info = trains_df[trains_df['TrainID'] == train_id]
        if train_info.empty:
            return 0
        
        # Get route info
        route_info = routes_df[(routes_df['TrainID'] == train_id) & (routes_df['StationSequence'] == station_id)]
        if route_info.empty:
            return 0
        
        # Prepare input data
        input_data = {
            'Weather': weather,
            'Temperature': temperature,
            'DayOfWeek': day_of_week,
            'IsHoliday': is_holiday,
            'Season': season,
            'TrainType': train_info.iloc[0]['TrainType'],
            'Distance': route_info.iloc[0]['Distance'],
            'StationOrder': route_info.iloc[0]['StationOrder'],
            'HaltTime': route_info.iloc[0]['HaltTime'],
            'DelayReason': 'Signal'  # Default reason
        }
        
        # Encode categorical variables
        for col in ['Weather', 'DayOfWeek', 'IsHoliday', 'Season', 'TrainType', 'DelayReason']:
            if col in label_encoders:
                try:
                    input_data[col + '_encoded'] = label_encoders[col].transform([input_data[col]])[0]
                except:
                    input_data[col + '_encoded'] = 0
        
        # Prepare features
        feature_cols = ['Weather_encoded', 'Temperature', 'DayOfWeek_encoded', 
                       'IsHoliday_encoded', 'Season_encoded', 'TrainType_encoded',
                       'Distance', 'StationOrder', 'HaltTime', 'DelayReason_encoded']
        
        import numpy as np
        X = pd.DataFrame([input_data])[feature_cols]
        
        # Predict
        prediction = model.predict(X)[0]
        
        return max(0, prediction)
    except Exception as e:
        print(f"Error predicting delay: {e}")
        return 0

# API Routes

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "model_loaded": model is not None})

@app.route('/api/stations', methods=['GET'])
def get_stations():
    """Get all stations"""
    stations = stations_df.to_dict('records')
    return jsonify(stations)

@app.route('/api/trains', methods=['GET'])
def get_trains():
    """Get all trains"""
    trains = trains_df.to_dict('records')
    return jsonify(trains)

@app.route('/api/search', methods=['POST'])
def search_trains():
    """Search trains between source and destination"""
    data = request.json
    source = data.get('source')
    destination = data.get('destination')
    date = data.get('date')
    
    print(f"\n=== SEARCH REQUEST ===")
    print(f"Source: {source}")
    print(f"Destination: {destination}")
    print(f"Date: {date}")
    
    # Find trains that have both source and destination in their route
    source_trains = routes_df[routes_df['StationSequence'] == source]['TrainID'].unique()
    dest_trains = routes_df[routes_df['StationSequence'] == destination]['TrainID'].unique()
    
    print(f"Source trains: {source_trains}")
    print(f"Dest trains: {dest_trains}")
    
    common_trains = list(set(source_trains) & set(dest_trains))
    
    print(f"Common trains: {common_trains}")
    
    results = []
    for train_id in common_trains:
        train_info = trains_df[trains_df['TrainID'] == train_id].iloc[0]
        source_route = routes_df[(routes_df['TrainID'] == train_id) & (routes_df['StationSequence'] == source)].iloc[0]
        dest_route = routes_df[(routes_df['TrainID'] == train_id) & (routes_df['StationSequence'] == destination)].iloc[0]
        
        # Calculate delay prediction
        predicted_delay = predict_delay_for_train(
            train_id, source, 'Clear', 25, 'Monday', 'No', 'Summer'
        )
        
        print(f"\n🚂 Train: {train_info['TrainName']} ({train_id})")
        print(f"📊 Predicted Delay: {round(float(predicted_delay))} minutes")
        
        # Check and send notifications if delay is significant
        if predicted_delay >= 15:
            print(f"⚠️ Delay >= 15min, checking for subscribers...")
            check_and_notify_delays(train_id, {
                'train_name': train_info['TrainName'],
                'delay': round(float(predicted_delay))
            })
        else:
            print(f"✅ Delay < 15min, no notification needed")
        
        # Get delay reasons for this train
        train_delays = delay_history_df[delay_history_df['TrainID'] == train_id]
        delay_reasons = {}
        if not train_delays.empty:
            reason_counts = train_delays['DelayReason'].value_counts()
            for reason, count in reason_counts.items():
                if reason != 'None':
                    delay_reasons[reason] = int(count)
        
        # Determine the correct order based on StationOrder
        if source_route['StationOrder'] > dest_route['StationOrder']:
            # Source comes after destination in route - this is a reverse journey
            distance = int(source_route['Distance'] - dest_route['Distance'])
            # For reverse journey, swap the times appropriately
            departure_time = source_route['DepartureTime'] if source_route['DepartureTime'] != 'End' else source_route['ArrivalTime']
            arrival_time = dest_route['ArrivalTime'] if dest_route['ArrivalTime'] != 'Start' else dest_route['DepartureTime']
        else:
            # Normal forward journey
            distance = int(dest_route['Distance'] - source_route['Distance'])
            # Get departure time from source station
            departure_time = source_route['DepartureTime']
            # Get arrival time at destination station
            arrival_time = dest_route['ArrivalTime']
        
        # Fallback: if we still have 'Start' or 'End', use the other time field
        if departure_time == 'Start' or departure_time == 'End':
            departure_time = source_route['DepartureTime'] if source_route['DepartureTime'] not in ['Start', 'End'] else source_route['ArrivalTime']
        
        if arrival_time == 'Start' or arrival_time == 'End':
            arrival_time = dest_route['ArrivalTime'] if dest_route['ArrivalTime'] not in ['Start', 'End'] else dest_route['DepartureTime']
        
        results.append({
            'TrainID': train_id,
            'TrainName': train_info['TrainName'],
            'TrainType': train_info['TrainType'],
            'DepartureTime': departure_time,
            'ArrivalTime': arrival_time,
            'Distance': abs(distance),  # Always show positive distance
            'PredictedDelay': round(float(predicted_delay)),  # Round to whole number
            'Classes': train_info['Classes'],
            'DelayReasons': delay_reasons
        })
    
    return jsonify(results)

@app.route('/api/train/<train_id>/route', methods=['GET'])
def get_train_route(train_id):
    """Get complete route for a train"""
    route = routes_df[routes_df['TrainID'] == train_id].sort_values('StationOrder')
    
    route_with_stations = route.merge(stations_df, left_on='StationSequence', right_on='StationID')
    
    result = route_with_stations.to_dict('records')
    return jsonify(result)

@app.route('/api/train/<train_id>/track', methods=['GET'])
def track_train(train_id):
    """Track current position of train"""
    try:
        # Simulate train position based on current time
        route = routes_df[routes_df['TrainID'] == train_id].sort_values('StationOrder')
        
        if route.empty:
            print(f"Train {train_id} not found in routes")
            return jsonify({"error": "Train not found"}), 404
        
        # Get current station (simulated)
        current_station_idx = min(len(route) - 1, max(0, len(route) // 2))
        current_station = route.iloc[current_station_idx]
        
        # Get station details
        station_info = stations_df[stations_df['StationID'] == current_station['StationSequence']].iloc[0]
        
        # Get coordinates for next station
        if current_station_idx + 1 < len(route):
            next_station = route.iloc[current_station_idx + 1]
            next_station_info = stations_df[stations_df['StationID'] == next_station['StationSequence']].iloc[0]
        else:
            next_station_info = station_info
        
        # Calculate predicted delay
        predicted_delay = predict_delay_for_train(
            train_id, current_station['StationSequence'], 'Clear', 25, 'Monday', 'No', 'Summer'
        )
        
        # Check and send notifications if delay is significant
        if predicted_delay >= 15:
            check_and_notify_delays(train_id, {
                'train_name': train_id,
                'delay': round(float(predicted_delay))
            })
        
        # Get delay reasons from history for this train
        train_delays = delay_history_df[delay_history_df['TrainID'] == train_id]
        delay_reasons = {}
        if not train_delays.empty:
            reason_counts = train_delays['DelayReason'].value_counts()
            for reason, count in reason_counts.items():
                if reason != 'None':
                    delay_reasons[reason] = int(count)
        
        # Get complete route with station details
        route_with_stations = route.merge(stations_df, left_on='StationSequence', right_on='StationID')
        route_list = []
        for idx, row in route_with_stations.iterrows():
            route_list.append({
                'StationID': row['StationID'],
                'StationName': row['StationName'],
                'City': row['City'],
                'Latitude': row['Latitude'],
                'Longitude': row['Longitude'],
                'ArrivalTime': row['ArrivalTime'],
                'DepartureTime': row['DepartureTime'],
                'StationOrder': int(row['StationOrder']),
                'IsCurrentStation': bool(row['StationSequence'] == current_station['StationSequence']),
                'IsPassed': bool(row['StationOrder'] < current_station['StationOrder'])
            })
        
        return jsonify({
            'TrainID': train_id,
            'CurrentStation': {
                'StationID': station_info['StationID'],
                'StationName': station_info['StationName'],
                'City': station_info['City'],
                'Latitude': float(station_info['Latitude']),
                'Longitude': float(station_info['Longitude']),
                'ScheduledArrival': current_station['ArrivalTime'],
                'ScheduledDeparture': current_station['DepartureTime']
            },
            'NextStation': {
                'StationID': next_station_info['StationID'],
                'StationName': next_station_info['StationName'],
                'City': next_station_info['City'],
                'Latitude': float(next_station_info['Latitude']),
                'Longitude': float(next_station_info['Longitude'])
            },
            'PredictedDelay': round(float(predicted_delay)),  # Round to whole number
            'Progress': round(float((current_station_idx / (len(route) - 1)) * 100), 2),
            'Route': route_list,
            'DelayReasons': delay_reasons
        })
    except Exception as e:
        print(f"Error in track_train: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/api/predict-delay', methods=['POST'])
def predict_delay():
    """Predict delay for given parameters"""
    data = request.json
    
    predicted_delay = predict_delay_for_train(
        data.get('train_id'),
        data.get('station_id'),
        data.get('weather', 'Clear'),
        data.get('temperature', 25),
        data.get('day_of_week', 'Monday'),
        data.get('is_holiday', 'No'),
        data.get('season', 'Summer')
    )
    
    return jsonify({
        'predicted_delay': round(predicted_delay),  # Round to whole number
        'status': 'success'
    })

@app.route('/api/alternatives', methods=['POST'])
def get_alternatives():
    """Get alternative transport options"""
    from datetime import datetime, timedelta
    
    data = request.json
    source = data.get('source')
    destination = data.get('destination')
    train_delay = data.get('train_delay', 0)
    
    # Get source and destination coordinates
    source_station = stations_df[stations_df['StationID'] == source].iloc[0]
    dest_station = stations_df[stations_df['StationID'] == destination].iloc[0]
    
    # Calculate distance
    distance = haversine_distance(
        source_station['Latitude'], source_station['Longitude'],
        dest_station['Latitude'], dest_station['Longitude']
    )
    
    # Get current time for scheduling
    now = datetime.now()
    
    alternatives = []
    
    # Flight option
    if distance > 500:
        flight_time = (distance / 800) * 60  # 800 km/h average
        # Next flight in 2 hours
        flight_departure = now + timedelta(hours=2)
        flight_arrival = flight_departure + timedelta(minutes=flight_time)
        alternatives.append({
            'type': 'Flight',
            'duration': round(flight_time + 120, 2),  # Add 2 hours for check-in
            'cost': round(distance * 3.5, 2),
            'available': True,
            'delay': 0,
            'departure_time': flight_departure.strftime('%I:%M %p'),
            'arrival_time': flight_arrival.strftime('%I:%M %p'),
            'next_available': '2 hours from now'
        })
    
    # Bus option
    bus_time = (distance / 50) * 60  # 50 km/h average
    # Next bus in 1 hour
    bus_departure = now + timedelta(hours=1)
    bus_arrival = bus_departure + timedelta(minutes=bus_time)
    alternatives.append({
        'type': 'Bus',
        'duration': round(bus_time, 2),
        'cost': round(distance * 1.2, 2),
        'available': True,
        'delay': 0,
        'departure_time': bus_departure.strftime('%I:%M %p'),
        'arrival_time': bus_arrival.strftime('%I:%M %p'),
        'next_available': '1 hour from now'
    })
    
    # Car option
    car_time = (distance / 80) * 60  # 80 km/h average
    # Car can leave immediately
    car_departure = now + timedelta(minutes=30)  # 30 min prep time
    car_arrival = car_departure + timedelta(minutes=car_time)
    alternatives.append({
        'type': 'Car',
        'duration': round(car_time, 2),
        'cost': round(distance * 2.5, 2),
        'available': True,
        'delay': 0,
        'departure_time': car_departure.strftime('%I:%M %p'),
        'arrival_time': car_arrival.strftime('%I:%M %p'),
        'next_available': '30 minutes from now'
    })
    
    return jsonify({
        'source': source_station['StationName'],
        'destination': dest_station['StationName'],
        'distance': round(distance, 2),
        'alternatives': alternatives,
        'train_delay': train_delay
    })

@app.route('/api/notifications/<user_id>', methods=['GET'])
def get_notifications(user_id):
    """Get notification history for a user"""
    from notification_service import notification_history
    
    notifications = notification_history.get(user_id, [])
    return jsonify({
        'notifications': notifications,
        'unread_count': sum(1 for n in notifications if not n.get('read', True))
    })

@app.route('/api/notifications/<user_id>/mark-read', methods=['POST'])
def mark_notification_read(user_id):
    """Mark notification as read"""
    from notification_service import notification_history
    
    data = request.get_json()
    notification_id = data.get('notification_id')
    
    if user_id in notification_history:
        for notif in notification_history[user_id]:
            if notif['id'] == notification_id:
                notif['read'] = True
                break
    
    return jsonify({'success': True})

@app.route('/api/notifications/<user_id>/mark-all-read', methods=['POST'])
def mark_all_notifications_read(user_id):
    """Mark all notifications as read"""
    from notification_service import notification_history
    
    if user_id in notification_history:
        for notif in notification_history[user_id]:
            notif['read'] = True
    
    return jsonify({'success': True})

@app.route('/api/user/<user_id>/email', methods=['POST'])
def update_user_email(user_id):
    """Update user email for notifications"""
    data = request.get_json()
    email = data.get('email')
    
    if not email:
        return jsonify({'error': 'Email is required'}), 400
    
    # Store email in user subscriptions
    from notification_service import user_subscriptions
    if user_id not in user_subscriptions:
        user_subscriptions[user_id] = []
    
    # Add email to user's subscription data
    user_subscriptions[user_id].append({
        'type': 'email',
        'email': email,
        'active': True
    })
    
    print(f"Email updated for user {user_id}: {email}")
    return jsonify({
        'success': True,
        'message': 'Email updated successfully',
        'email': email
    })

@app.route('/api/test-email', methods=['POST'])
def test_email():
    """Test email notification"""
    try:
        from notification_service import send_email_notification
        
        data = request.get_json()
        to_email = data.get('email')
        train_name = data.get('train_name', 'Test Train')
        train_id = data.get('train_id', 'TEST001')
        delay = data.get('delay', 25)
        
        if not to_email:
            return jsonify({
                'error': 'Email is required. Please register/login with a valid email before testing.'
            }), 400
        
        message = f"⚠️ {train_name} is delayed by {delay} minutes!"
        
        success = send_email_notification(to_email, train_name, train_id, delay, message)
        
        if success:
            return jsonify({
                'success': True,
                'message': f'Test email sent to {to_email}'
            })
        else:
            return jsonify({
                'error': 'Failed to send email. Check backend logs for details.'
            }), 500
    except Exception as e:
        print(f"Error in test email: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/trigger-notification', methods=['POST'])
def trigger_notification():
    """Manually trigger notification check for a train"""
    try:
        from notification_service import check_and_notify_delays, user_subscriptions
        
        data = request.get_json()
        train_id = data.get('train_id', 'TR002')
        train_name = data.get('train_name', 'Duronto Express')
        delay = data.get('delay')  # Don't use default, must be provided
        
        if delay is None:
            return jsonify({'error': 'Delay value is required'}), 400
        
        delay = int(delay)  # Ensure it's an integer
        
        print(f"\n=== MANUAL NOTIFICATION TRIGGER ===")
        print(f"Train: {train_name} ({train_id})")
        print(f"Delay from request: {delay} minutes")
        print(f"Active subscriptions: {len(user_subscriptions)}")
        
        # Trigger notification check
        check_and_notify_delays(train_id, {
            'train_name': train_name,
            'delay': delay
        })
        
        return jsonify({
            'success': True,
            'message': f'Notification check triggered for {train_name}',
            'train_id': train_id,
            'delay': delay,
            'subscribers': len(user_subscriptions)
        })
    except Exception as e:
        print(f"Error triggering notification: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500
    
    data = request.json
    notification_id = data.get('notification_id')
    
    if user_id in notification_history:
        for notif in notification_history[user_id]:
            if notif['id'] == notification_id:
                notif['read'] = True
                break
    
    return jsonify({'status': 'success'})

@app.route('/api/notifications/<user_id>/mark-all-read', methods=['POST'])
def mark_all_read(user_id):
    """Mark all notifications as read"""
    from notification_service import notification_history
    
    if user_id in notification_history:
        for notif in notification_history[user_id]:
            notif['read'] = True
    
    return jsonify({'status': 'success'})

@app.route('/api/test-subscribe-and-notify', methods=['POST'])
def test_subscribe_and_notify():
    """Test complete flow: Subscribe to train + trigger notification if delay exists"""
    try:
        from notification_service import (
            user_subscriptions, active_users, notification_history,
            check_and_notify_delays, send_delay_notification
        )
        
        data = request.get_json()
        user_id = data.get('user_id')
        user_email = data.get('email')
        train_id = data.get('train_id')
        train_name = data.get('train_name')
        threshold = data.get('threshold', 15)
        current_delay = data.get('delay', 25)
        
        print(f"\n=== SUBSCRIBE & NOTIFY TEST ===")
        print(f"User: {user_id} ({user_email})")
        print(f"Train: {train_name} ({train_id})")
        print(f"Threshold: {threshold} minutes")
        print(f"Current Delay: {current_delay} minutes")
        
        # Step 1: Subscribe user to train
        if user_id not in user_subscriptions:
            user_subscriptions[user_id] = []
        
        # Remove existing subscription if any
        user_subscriptions[user_id] = [
            s for s in user_subscriptions[user_id] 
            if s.get('type') != 'train' or s.get('train_id') != train_id
        ]
        
        # Add new subscription
        user_subscriptions[user_id].append({
            'type': 'train',
            'train_id': train_id,
            'threshold': threshold,
            'active': True,
            'subscribed_at': datetime.now().isoformat()
        })
        
        # Add email to user subscriptions
        if user_email:
            user_subscriptions[user_id].append({
                'type': 'email',
                'email': user_email,
                'active': True
            })
        
        print(f"✅ User {user_id} subscribed to {train_name} (threshold: {threshold} min)")
        
        # Step 2: Check if delay exceeds threshold and send notification
        user_emails = {user_id: user_email} if user_email else {}
        
        check_and_notify_delays(train_id, {
            'train_name': train_name,
            'delay': current_delay
        }, user_emails=user_emails)
        
        # Step 3: Return results
        notifications_sent = len(notification_history.get(user_id, []))
        
        return jsonify({
            'success': True,
            'message': f'Subscribed to {train_name} and checked for delays',
            'subscribed': True,
            'train_id': train_id,
            'train_name': train_name,
            'threshold': threshold,
            'current_delay': current_delay,
            'notification_triggered': current_delay >= threshold,
            'email_sent': current_delay >= threshold and user_email is not None,
            'user_email': user_email,
            'total_notifications': notifications_sent
        })
    except Exception as e:
        print(f"Error in subscribe and notify test: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

@app.route('/api/train-rankings', methods=['GET'])
def get_train_rankings():
    """Get train performance rankings based on punctuality"""
    try:
        # Calculate performance metrics for each train
        train_performance = []
        
        for train_id in trains_df['TrainID'].unique():
            train_info = trains_df[trains_df['TrainID'] == train_id].iloc[0]
            train_delays = delay_history_df[delay_history_df['TrainID'] == train_id]
            
            if train_delays.empty:
                continue
            
            # Calculate metrics
            total_trips = len(train_delays)
            on_time_trips = len(train_delays[train_delays['DelayMinutes'] <= 5])
            delayed_trips = len(train_delays[train_delays['DelayMinutes'] > 5])
            
            avg_delay = train_delays['DelayMinutes'].mean()
            max_delay = train_delays['DelayMinutes'].max()
            min_delay = train_delays['DelayMinutes'].min()
            median_delay = train_delays['DelayMinutes'].median()
            
            # Punctuality percentage (on-time = delay <= 5 mins)
            punctuality_rate = (on_time_trips / total_trips) * 100
            
            # Performance score (0-100)
            # Based on: punctuality rate (60%), avg delay (30%), max delay (10%)
            avg_delay_score = max(0, 100 - (avg_delay * 2))  # Penalize high avg delay
            max_delay_score = max(0, 100 - (max_delay * 0.5))  # Penalize extreme delays
            performance_score = (punctuality_rate * 0.6) + (avg_delay_score * 0.3) + (max_delay_score * 0.1)
            
            # Get delay reasons breakdown
            delay_reasons = {}
            if delayed_trips > 0:
                reason_counts = train_delays[train_delays['DelayMinutes'] > 5]['DelayReason'].value_counts()
                for reason, count in reason_counts.items():
                    if reason != 'None':
                        delay_reasons[reason] = int(count)
            
            # Get recent trend (last 10 records)
            recent_delays = train_delays.tail(10)
            recent_avg_delay = recent_delays['DelayMinutes'].mean()
            trend = 'improving' if recent_avg_delay < avg_delay else 'declining'
            if abs(recent_avg_delay - avg_delay) < 2:
                trend = 'stable'
            
            train_performance.append({
                'TrainID': train_id,
                'TrainName': train_info['TrainName'],
                'TrainType': train_info['TrainType'],
                'Source': train_info['SourceStation'],
                'Destination': train_info['DestinationStation'],
                'TotalTrips': total_trips,
                'OnTimeTrips': on_time_trips,
                'DelayedTrips': delayed_trips,
                'PunctualityRate': round(punctuality_rate, 2),
                'AverageDelay': round(avg_delay, 2),
                'MedianDelay': round(median_delay, 2),
                'MaxDelay': int(max_delay),
                'MinDelay': int(min_delay),
                'PerformanceScore': round(performance_score, 2),
                'DelayReasons': delay_reasons,
                'Trend': trend,
                'RecentAverageDelay': round(recent_avg_delay, 2)
            })
        
        # Sort by performance score
        train_performance.sort(key=lambda x: x['PerformanceScore'], reverse=True)
        
        # Add rankings
        for idx, train in enumerate(train_performance, 1):
            train['Rank'] = idx

        n = len(train_performance)
        if n == 0:
            return jsonify({
                'rankings': [],
                'total_trains': 0,
                'overall_stats': {
                    'total_trains': 0,
                    'avg_punctuality': 0,
                    'avg_delay': 0,
                    'most_punctual': None,
                    'least_punctual': None
                }
            })
        
        return jsonify({
            'rankings': train_performance,
            'total_trains': n,
            'overall_stats': {
                'total_trains': n,
                'avg_punctuality': round(sum(t['PunctualityRate'] for t in train_performance) / n, 2),
                'avg_delay': round(sum(t['AverageDelay'] for t in train_performance) / n, 2),
                'most_punctual': train_performance[0]['TrainName'],
                'least_punctual': train_performance[-1]['TrainName']
            }
        })
        
    except Exception as e:
        print(f"Error calculating rankings: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

# Serve React static files
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    """Serve the React frontend"""
    static_folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'dist')
    
    if path != "" and os.path.exists(os.path.join(static_folder, path)):
        return send_from_directory(static_folder, path)
    else:
        return send_from_directory(static_folder, 'index.html')

if __name__ == '__main__':
    load_data()
    load_model()
    
    # Check if frontend is built
    frontend_dist = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend', 'dist')
    if not os.path.exists(frontend_dist):
        print("⚠️  Frontend not built. Building frontend...")
        import subprocess
        try:
            frontend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend')
            subprocess.run(['npm', 'install'], cwd=frontend_dir, check=True)
            subprocess.run(['npm', 'run', 'build'], cwd=frontend_dir, check=True)
            print("✅ Frontend built successfully")
        except Exception as e:
            print(f"❌ Error building frontend: {e}")
            print("You can manually build it by running: cd frontend && npm run build")
    
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)
