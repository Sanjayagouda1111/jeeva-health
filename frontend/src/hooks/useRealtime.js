import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';

export const useRealtime = () => {
  const { user } = useAuth();
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [newBookingAlert, setNewBookingAlert] = useState(null);
  const [doctorLocation, setDoctorLocation] = useState(null);
  const [patientLocation, setPatientLocation] = useState(null);

  const sendMessage = useCallback((type, data) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type, ...data }));
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    const ws = new WebSocket('ws://localhost:5000');
    socketRef.current = ws;

    ws.onopen = () => {
      console.log('🔌 WebSocket connected');
      setIsConnected(true);
      ws.send(JSON.stringify({ type: 'register', userId: user.id.toString() }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📨 WebSocket message:', data.type);

      switch (data.type) {
        case 'NEW_APPOINTMENT':
          setNewBookingAlert(data);
          break;
        case 'DOCTOR_LOCATION_UPDATE':
          setDoctorLocation({ lat: data.latitude, lng: data.longitude });
          break;
        case 'PATIENT_LOCATION_UPDATE':
          setPatientLocation({ lat: data.latitude, lng: data.longitude });
          break;
        default:
          break;
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
      console.log('🔌 WebSocket disconnected');
      setIsConnected(false);
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [user?.id]);

  return {
    socket: socketRef.current,
    isConnected,
    newBookingAlert,
    doctorLocation,
    patientLocation,
    sendMessage
  };
};