import axios from 'axios';

// Use relative URL for production (when served by Flask) and full URL for development
const API_BASE_URL = import.meta.env.DEV ? 'http://localhost:5000/api' : '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getStations = async () => {
  const response = await api.get('/stations');
  return response.data;
};

export const getTrains = async () => {
  const response = await api.get('/trains');
  return response.data;
};

export const searchTrains = async (source, destination, date) => {
  const response = await api.post('/search', { source, destination, date });
  return response.data;
};

export const getTrainRoute = async (trainId) => {
  const response = await api.get(`/train/${trainId}/route`);
  return response.data;
};

export const trackTrain = async (trainId) => {
  const response = await api.get(`/train/${trainId}/track`);
  return response.data;
};

export const predictDelay = async (data) => {
  const response = await api.post('/predict-delay', data);
  return response.data;
};

export const getAlternatives = async (source, destination, trainDelay) => {
  const response = await api.post('/alternatives', { source, destination, trainDelay });
  return response.data;
};

export const getTrainRankings = async () => {
  const response = await api.get('/train-rankings');
  return response.data;
};

export default api;
