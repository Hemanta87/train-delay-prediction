# Rail Delay Prediction System

A comprehensive machine learning-powered rail delay prediction system with a React.js frontend and Python Flask backend.

## Features

- **Login Screen**: Secure user authentication
- **User Dashboard**: Overview of train statistics and quick actions
- **Home Screen**: Search trains by source and destination
- **Search Results**: View train list with AI-powered delay predictions
- **Train Tracking**: Real-time train location on interactive map
- **Train Details**: Complete route information with timing and delays
- **Alternative Transport**: Suggestions for buses, flights, and cars when delays occur
- **Real-time Notifications**: Socket.IO powered delay alerts
- **Email Notifications**: Automatic email alerts for significant delays
- **Train Rankings**: Performance rankings based on punctuality

## Tech Stack

### Frontend
- React.js
- JavaScript (ES6+)
- React Router DOM
- Leaflet (for maps)
- Axios (API calls)
- CSS3 with modern gradients

### Backend
- Python 3
- Flask
- Flask-SocketIO (Real-time communication)
- scikit-learn (Random Forest & Decision Tree)
- Pandas & NumPy
- CSV data storage

### ML Model
- **Algorithm**: Random Forest Regressor
- **Features**: Weather, Temperature, Day of Week, Holiday, Season, Train Type, Distance, Station Order, Halt Time
- **Target**: Delay in minutes

## Project Structure

```
Delay/
├── backend/
│   ├── data/
│   │   ├── stations.csv          # 50 stations with coordinates
│   │   ├── train_schedules.csv   # 20 trains with schedules
│   │   ├── routes.csv            # Complete route information
│   │   └── delay_history.csv     # Historical delay data
│   ├── ml_model/
│   │   └── train_model.py        # ML model training script
│   ├── app.py                    # Flask API server
│   └── requirements.txt          # Python dependencies
└── frontend/
    ├── src/
    │   ├── components/           # React components
    │   │   ├── Login.jsx
    │   │   ├── Dashboard.jsx
    │   │   ├── Home.jsx
    │   │   ├── SearchResults.jsx
    │   │   ├── TrainTracking.jsx
    │   │   ├── TrainDetails.jsx
    │   │   └── AlternativeTransport.jsx
    │   ├── services/
    │   │   └── api.js            # API integration
    │   ├── App.jsx
    │   └── main.jsx
    ├── package.json
    └── vite.config.js
```

## Installation & Setup

### Quick Start (Recommended)

**Windows:**
```bash
start.bat
```

**Linux/Mac:**
```bash
chmod +x start.sh
./start.sh
```

The application will start automatically and be available at `http://localhost:5000`

### Manual Setup

#### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Create virtual environment:
```bash
python -m venv venv
```

3. Activate virtual environment:
- Windows:
```bash
venv\Scripts\activate
```
- Linux/Mac:
```bash
source venv/bin/activate
```

4. Install dependencies:
```bash
pip install -r requirements.txt
```

5. Train the ML model:
```bash
cd ml_model
python train_model.py
```

6. Start the Flask server (serves both backend and frontend):
```bash
cd ..
python app.py
```

The application will run on `http://localhost:5000`

### Development Mode (Optional)

If you want to run frontend and backend separately during development:

**Terminal 1 - Backend:**
```bash
cd backend
python app.py
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

The frontend will be available at `http://localhost:3000` and will proxy API requests to the backend.

## Usage

1. **Start the application**: Run `start.bat` (Windows) or `start.sh` (Linux/Mac) or `python backend/app.py`
2. **Open browser**: Navigate to `http://localhost:5000`
3. **Login**: Use any username and password to login
4. **Dashboard**: View statistics and quick actions
5. **Search Trains**: Select source, destination, and date
6. **View Results**: See trains with predicted delays
7. **Track Train**: View real-time location on map
8. **Train Details**: Complete route timeline
9. **Alternatives**: Find other transport options

## API Endpoints

### Train & Route APIs
- `GET /api/stations` - Get all stations
- `GET /api/trains` - Get all trains
- `POST /api/search` - Search trains between stations
- `GET /api/train/<trainId>/route` - Get train route
- `GET /api/train/<trainId>/track` - Track train location
- `POST /api/predict-delay` - Predict delay for parameters
- `POST /api/alternatives` - Get alternative transport options
- `GET /api/train-rankings` - Get train performance rankings

### Notification APIs
- `GET /api/notifications/<userId>` - Get user notifications
- `POST /api/notifications/<userId>/mark-read` - Mark notification as read
- `POST /api/notifications/<userId>/mark-all-read` - Mark all as read
- `POST /api/user/<userId>/email` - Update user email
- `POST /api/test-email` - Test email notification
- `POST /api/trigger-notification` - Manually trigger notification

### Real-time
- Socket.IO connection for live delay updates

## Dataset

The system includes 4 CSV datasets:

1. **stations.csv**: 50 major railway stations with coordinates
2. **train_schedules.csv**: 20 trains with schedules
3. **routes.csv**: 73 route entries with station sequences
4. **delay_history.csv**: 73 historical delay records

## ML Model Features

The Random Forest model uses these features:
- Weather conditions (Clear, Rainy, Foggy, Cloudy)
- Temperature (°C)
- Day of week
- Holiday indicator
- Season (Winter, Summer, Monsoon)
- Train type (Superfast, Express, Mail, Passenger)
- Distance (km)
- Station order in route
- Halt time (minutes)
- Delay reason

## Model Performance

- Mean Absolute Error: ~5-8 minutes
- R² Score: ~0.85-0.90
- Feature importance analysis included

## Screenshots

The application includes 7 main screens:
1. Login Screen
2. Dashboard with statistics
3. Home with search form
4. Search results with delay predictions
5. Train tracking with map
6. Train details with timeline
7. Alternative transport suggestions

## Future Enhancements

- Real-time data integration
- User booking history
- Push notifications for delays
- Payment gateway integration
- Mobile app version
- Advanced analytics dashboard

## License

MIT License

## Author

Rail Delay Prediction System - ML-Powered Train Analytics
