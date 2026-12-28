import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.tree import DecisionTreeRegressor, DecisionTreeClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score, accuracy_score
import pickle
import os

class DelayPredictionModel:
    def __init__(self):
        self.model = None
        self.label_encoders = {}
        self.features = ['Weather', 'Temperature', 'DayOfWeek', 'IsHoliday', 'Season', 
                        'TrainType', 'Distance', 'StationOrder', 'HaltTime', 'DelayReason']
        
    def load_data(self, delay_history_path, routes_path, train_schedules_path):
        """Load and merge all datasets"""
        print("Loading datasets...")
        delay_df = pd.read_csv(delay_history_path)
        routes_df = pd.read_csv(routes_path)
        trains_df = pd.read_csv(train_schedules_path)
        
        # Merge datasets
        merged_df = delay_df.merge(routes_df[['TrainID', 'StationSequence', 'StationOrder', 
                                               'Distance', 'HaltTime']], 
                                  left_on=['TrainID', 'StationID'], 
                                  right_on=['TrainID', 'StationSequence'], how='left')
        merged_df = merged_df.merge(trains_df[['TrainID', 'TrainType']], on='TrainID', how='left')
        
        print(f"Dataset shape: {merged_df.shape}")
        return merged_df
    
    def preprocess_data(self, df):
        """Preprocess the data for training"""
        print("Preprocessing data...")
        
        # Encode categorical variables
        categorical_cols = ['Weather', 'DayOfWeek', 'IsHoliday', 'Season', 'TrainType', 'DelayReason']
        
        for col in categorical_cols:
            le = LabelEncoder()
            df[col + '_encoded'] = le.fit_transform(df[col].astype(str))
            self.label_encoders[col] = le
        
        # Prepare features and target
        feature_cols = ['Weather_encoded', 'Temperature', 'DayOfWeek_encoded', 
                       'IsHoliday_encoded', 'Season_encoded', 'TrainType_encoded',
                       'Distance', 'StationOrder', 'HaltTime', 'DelayReason_encoded']
        
        X = df[feature_cols]
        y = df['DelayMinutes']
        
        return X, y
    
    def train_model(self, X, y, model_type='random_forest'):
        """Train the delay prediction model"""
        print(f"Training {model_type} model...")
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        
        if model_type == 'random_forest':
            self.model = RandomForestRegressor(
                n_estimators=100,
                max_depth=10,
                min_samples_split=5,
                min_samples_leaf=2,
                random_state=42,
                n_jobs=-1
            )
        elif model_type == 'decision_tree':
            self.model = DecisionTreeRegressor(
                max_depth=10,
                min_samples_split=5,
                min_samples_leaf=2,
                random_state=42
            )
        
        # Train model
        self.model.fit(X_train, y_train)
        
        # Evaluate model
        y_pred = self.model.predict(X_test)
        
        mae = mean_absolute_error(y_test, y_pred)
        mse = mean_squared_error(y_test, y_pred)
        rmse = np.sqrt(mse)
        r2 = r2_score(y_test, y_pred)
        
        print("\nModel Evaluation Metrics:")
        print(f"Mean Absolute Error: {mae:.2f} minutes")
        print(f"Root Mean Squared Error: {rmse:.2f} minutes")
        print(f"R² Score: {r2:.4f}")
        
        # Feature importance
        if hasattr(self.model, 'feature_importances_'):
            feature_importance = pd.DataFrame({
                'feature': self.features,
                'importance': self.model.feature_importances_
            }).sort_values('importance', ascending=False)
            print("\nFeature Importance:")
            print(feature_importance)
        
        return self.model
    
    def predict_delay(self, input_data):
        """Predict delay for new data"""
        if self.model is None:
            raise Exception("Model not trained yet!")
        
        # Convert input to DataFrame
        df = pd.DataFrame([input_data])
        
        # Encode categorical variables
        for col in ['Weather', 'DayOfWeek', 'IsHoliday', 'Season', 'TrainType', 'DelayReason']:
            if col in df.columns:
                le = self.label_encoders[col]
                df[col + '_encoded'] = le.transform(df[col].astype(str))
        
        # Prepare features
        feature_cols = ['Weather_encoded', 'Temperature', 'DayOfWeek_encoded', 
                       'IsHoliday_encoded', 'Season_encoded', 'TrainType_encoded',
                       'Distance', 'StationOrder', 'HaltTime', 'DelayReason_encoded']
        
        X = df[feature_cols]
        
        # Predict
        prediction = self.model.predict(X)[0]
        
        return max(0, prediction)  # Delay can't be negative
    
    def save_model(self, model_path='models/delay_model.pkl', encoders_path='models/label_encoders.pkl'):
        """Save trained model and encoders"""
        os.makedirs(os.path.dirname(model_path), exist_ok=True)
        
        with open(model_path, 'wb') as f:
            pickle.dump(self.model, f)
        
        with open(encoders_path, 'wb') as f:
            pickle.dump(self.label_encoders, f)
        
        print(f"Model saved to {model_path}")
        print(f"Label encoders saved to {encoders_path}")
    
    def load_model(self, model_path='models/delay_model.pkl', encoders_path='models/label_encoders.pkl'):
        """Load trained model and encoders"""
        with open(model_path, 'rb') as f:
            self.model = pickle.load(f)
        
        with open(encoders_path, 'rb') as f:
            self.label_encoders = pickle.load(f)
        
        print("Model and encoders loaded successfully")


def main():
    # Initialize model
    model = DelayPredictionModel()
    
    # Load data
    delay_history_path = '../data/delay_history.csv'
    routes_path = '../data/routes.csv'
    train_schedules_path = '../data/train_schedules.csv'
    
    df = model.load_data(delay_history_path, routes_path, train_schedules_path)
    
    # Preprocess data
    X, y = model.preprocess_data(df)
    
    # Train model (try both Random Forest and Decision Tree)
    print("\n" + "="*50)
    print("Training Random Forest Model")
    print("="*50)
    model.train_model(X, y, model_type='random_forest')
    
    # Save model
    model.save_model()
    
    # Test prediction
    print("\n" + "="*50)
    print("Testing Prediction")
    print("="*50)
    
    test_input = {
        'Weather': 'Clear',
        'Temperature': 20,
        'DayOfWeek': 'Monday',
        'IsHoliday': 'No',
        'Season': 'Winter',
        'TrainType': 'Superfast',
        'Distance': 500,
        'StationOrder': 3,
        'HaltTime': 5,
        'DelayReason': 'Signal'
    }
    
    predicted_delay = model.predict_delay(test_input)
    print(f"Predicted delay: {predicted_delay:.2f} minutes")
    
    print("\nModel training complete!")


if __name__ == "__main__":
    main()
