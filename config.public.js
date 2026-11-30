const API_BASE = ['localhost','127.0.0.1'].includes(location.hostname)
  ? `${location.protocol}//${location.hostname}:3000/api`
  : 'https://monster-reviews-api.onrender.com/api';
