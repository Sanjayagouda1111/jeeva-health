import axios from 'axios';
import socketService from './socket';

const API = axios.create({
  baseURL: 'http://localhost:5000/api',
  withCredentials: true,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  }
});

// Request interceptor for authentication
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// ==================== AUTHENTICATION ====================
export const auth = {
  signup: (data) => API.post('/auth/signup', data),
  login: (data) => API.post('/auth/login', data),
  logout: () => API.post('/auth/logout'),
  getCurrentUser: () => API.get('/auth/me'),
  changePassword: (data) => API.put('/auth/change-password', data),
};

// ==================== BOOKINGS / APPOINTMENTS ====================
export const bookings = {
  create: (data) => API.post('/bookings', data),
  getAll: (filters = {}) => {
    const queryParams = new URLSearchParams(filters).toString();
    return API.get(`/bookings${queryParams ? `?${queryParams}` : ''}`);
  },
  getById: (id) => API.get(`/bookings/${id}`),
  assignDoctor: (data) => API.patch('/bookings/assign-doctor', data),
  getPendingRequests: () => API.get('/bookings?status=pending_admin'),
  getAllWithDetails: () => API.get('/bookings/admin/all'),
  getAssignedToDoctor: (doctorId) => 
    API.get(`/bookings?doctorId=${doctorId}&status=doctor_assigned`),
  getConfirmedByDoctor: (doctorId) => 
    API.get(`/bookings?doctorId=${doctorId}&status=confirmed_paid`),
  getCompletedByDoctor: (doctorId) => 
    API.get(`/bookings?doctorId=${doctorId}&status=visited`),
  proposeTimeSlot: (data) => 
    API.patch(`/bookings/${data.bookingId}/propose-slot`, {
      doctorId: data.doctorId,
      proposedSlot: data.proposedSlot
    }),
  markVisitCompleted: (data) => 
    API.patch(`/bookings/${data.bookingId}/complete`, {
      doctorId: data.doctorId
    }),
  getMyBookings: (patientId) => 
    API.get(`/bookings?patientId=${patientId}`),
  confirmPayment: (data) => 
    API.patch(`/bookings/${data.bookingId}/confirm-payment`, {
      paymentId: data.paymentId,
      paymentDone: true
    }),
  submitFeedback: (data) => 
    API.patch(`/bookings/${data.bookingId}/feedback`, {
      feedback: data.feedback,
      rating: data.rating
    }),
  assignNearestDoctor: (data) => API.put('/bookings/assign-nearest', data),
  proposeSlot: (data) => API.put('/bookings/propose-slot', data),
  reject: (data) => API.put('/bookings/reject', data),
  confirm: (data) => API.put('/bookings/confirm-payment', data),
  markVisited: (data) => API.put('/bookings/mark-visited', data),
};

// ==================== PAYMENTS ====================
export const payments = {
  createOrder: (data) => API.post('/payments/create-order', data),
  verify: (data) => API.post('/payments/verify', data),
  getMyPayments: () => API.get('/payments/my-payments'),
  getByBookingId: (bookingId) => API.get(`/payments/booking/${bookingId}`),
};

// ==================== USERS MANAGEMENT ====================
export const users = {
  getDoctors: () => API.get('/users/doctors'),
  getPatients: () => API.get('/users/patients'),
  getAll: () => API.get('/users'),
  getById: (id) => API.get(`/users/${id}`),
  updateProfile: (id, data) => API.put(`/users/${id}`, data),
  updateRole: (id, role) => API.patch(`/users/${id}/role`, { role }),
  deleteUser: (id) => API.delete(`/users/${id}`),
  updateLocation: (latitude, longitude) => 
    API.patch('/users/location', { latitude, longitude }),
  updateAvailability: (isAvailable) => 
    API.patch('/users/availability', { isAvailable }),
};

// ==================== EMERGENCY SERVICES ====================
export const emergency = {
  // Trigger emergency request
  trigger: (data) => API.post('/emergency/trigger', data),
  
  // Update live location during emergency
  updateLocation: (data) => API.post('/emergency/location', data),
  
  // Get active emergencies (admin/doctor)
  getActiveEmergencies: () => API.get('/emergency/active'),
  
  // Resolve emergency
  resolveEmergency: (id) => API.patch(`/emergency/${id}/resolve`),
  
  // Get nearby doctors for emergency
  getNearbyDoctors: (latitude, longitude) => 
    API.get(`/emergency/nearby-doctors?lat=${latitude}&lng=${longitude}`),
  
  // Send SOS alert
  sendSOS: (data) => API.post('/emergency/sos', data),
};

// ==================== NOTIFICATIONS ====================
export const notifications = {
  getAll: () => API.get('/notifications'),
  getUnreadCount: () => API.get('/notifications/unread/count'),
  markRead: (id) => API.put(`/notifications/${id}/read`, {}),
  markAllRead: () => API.put('/notifications/read-all', {}),
  delete: (id) => API.delete(`/notifications/${id}`),
};

// ==================== STATISTICS / DASHBOARD ====================
export const stats = {
  getAdminStats: () => API.get('/stats/admin'),
  getDoctorStats: (doctorId) => API.get(`/stats/doctor/${doctorId}`),
  getPatientStats: (patientId) => API.get(`/stats/patient/${patientId}`),
  getRevenueStats: () => API.get('/stats/revenue'),
};

// ==================== REAL-TIME TRACKING (Socket.io) ====================
export const realtime = {
  initializeSocket: (userId) => socketService.initialize(userId),
  
  updateDoctorLocation: (doctorId, latitude, longitude, appointmentId) => {
    socketService.updateDoctorLocation(doctorId, latitude, longitude, appointmentId);
  },
  
  startLiveTracking: (appointmentId, doctorId) => {
    socketService.startLiveTracking(appointmentId, doctorId);
  },
  
  getNearbyDoctors: (patientId, latitude, longitude, radius = 10) => {
    socketService.getNearbyDoctors(patientId, latitude, longitude, radius);
  },
  
  doctorArrived: (appointmentId, doctorId) => {
    socketService.doctorArrived(appointmentId, doctorId);
  },
  
  on: (eventName, callback) => socketService.on(eventName, callback),
  off: (eventName, callback) => socketService.off(eventName, callback),
  disconnect: () => socketService.disconnect(),
  isConnected: () => socketService.isConnected,
};

// ==================== HELPER FUNCTIONS ====================
export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('token', token);
    API.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    localStorage.removeItem('token');
    delete API.defaults.headers.common['Authorization'];
  }
};

export const getAuthToken = () => localStorage.getItem('token');

export const isAuthenticated = () => !!localStorage.getItem('token');

export const getUserRole = () => {
  const user = localStorage.getItem('user');
  if (user) {
    try {
      return JSON.parse(user).role;
    } catch (e) {
      return null;
    }
  }
  return null;
};

export const getUser = () => {
  const user = localStorage.getItem('user');
  if (user) {
    try {
      return JSON.parse(user);
    } catch (e) {
      return null;
    }
  }
  return null;
};

export default API;