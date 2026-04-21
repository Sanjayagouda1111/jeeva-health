import { io } from 'socket.io-client';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.eventListeners = new Map();
  }

  initialize(userId) {
    if (this.socket && this.isConnected) {
      console.log('Socket already connected');
      return this.socket;
    }

    this.socket = io('http://localhost:5000', {
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      console.log('✅ Socket connected');
      this.isConnected = true;
      this.socket.emit('register-user', userId);
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Socket disconnected');
      this.isConnected = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.isConnected = false;
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log(`Reconnected after ${attemptNumber} attempts`);
      this.isConnected = true;
      if (userId) {
        this.socket.emit('register-user', userId);
      }
    });

    return this.socket;
  }

  getSocket() {
    if (!this.socket || !this.isConnected) {
      console.warn('Socket not connected. Call initialize() first.');
      return null;
    }
    return this.socket;
  }

  updateDoctorLocation(doctorId, latitude, longitude, appointmentId) {
    const socket = this.getSocket();
    if (socket) {
      socket.emit('update-doctor-location', { 
        doctorId, 
        latitude, 
        longitude, 
        appointmentId 
      });
    }
  }

  startLiveTracking(appointmentId, doctorId) {
    const socket = this.getSocket();
    if (socket) {
      socket.emit('start-live-tracking', { appointmentId, doctorId });
    }
  }

  getNearbyDoctors(patientId, latitude, longitude, radius = 10) {
    const socket = this.getSocket();
    if (socket) {
      socket.emit('get-nearby-doctors', { 
        patientId, 
        latitude, 
        longitude, 
        radius 
      });
    }
  }

  doctorArrived(appointmentId, doctorId) {
    const socket = this.getSocket();
    if (socket) {
      socket.emit('doctor-arrived', { appointmentId, doctorId });
    }
  }

  on(eventName, callback) {
    const socket = this.getSocket();
    if (socket) {
      if (!this.eventListeners.has(eventName)) {
        this.eventListeners.set(eventName, []);
      }
      this.eventListeners.get(eventName).push(callback);
      socket.on(eventName, callback);
    }
  }

  off(eventName, callback) {
    const socket = this.getSocket();
    if (socket) {
      if (callback) {
        socket.off(eventName, callback);
        const listeners = this.eventListeners.get(eventName);
        if (listeners) {
          const index = listeners.indexOf(callback);
          if (index > -1) listeners.splice(index, 1);
        }
      } else {
        socket.off(eventName);
        this.eventListeners.delete(eventName);
      }
    }
  }

  removeAllListeners() {
    const socket = this.getSocket();
    if (socket) {
      this.eventListeners.forEach((listeners, eventName) => {
        listeners.forEach(callback => {
          socket.off(eventName, callback);
        });
      });
      this.eventListeners.clear();
    }
  }

  disconnect() {
    if (this.socket) {
      this.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      console.log('Socket disconnected');
    }
  }
}

const socketService = new SocketService();
export default socketService;