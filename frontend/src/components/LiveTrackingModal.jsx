import React, { useState, useEffect } from 'react';
import FreeMap from './FreeMap'; // You can switch to any map component
import styles from './LiveTrackingModal.module.css';

const LiveTrackingModal = ({ 
  appointmentId, 
  doctorId, 
  patientId, 
  patientName,
  doctorName,
  onClose 
}) => {
  const [doctorLocation, setDoctorLocation] = useState(null);
  const [patientLocation, setPatientLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [duration, setDuration] = useState(null);
  const [isTracking, setIsTracking] = useState(true);
  const [ws, setWs] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  // Connect to WebSocket for real-time updates
  useEffect(() => {
    const socket = new WebSocket('ws://localhost:5000');
    
    socket.onopen = () => {
      console.log('🔌 Connected to tracking server');
      socket.send(JSON.stringify({
        type: 'join-tracking',
        appointmentId: appointmentId,
        userId: patientId || doctorId,
        role: patientId ? 'patient' : 'doctor'
      }));
    };
    
    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'doctor-location-update') {
        setDoctorLocation({
          lat: data.latitude,
          lng: data.longitude
        });
        setLastUpdate(new Date());
        
        // Calculate distance if patient location exists
        if (patientLocation) {
          const dist = calculateDistance(
            data.latitude, data.longitude,
            patientLocation.lat, patientLocation.lng
          );
          setDistance(dist.toFixed(1));
          setDuration(Math.ceil(dist * 5)); // 5 min per km approx
        }
      }
      
      if (data.type === 'patient-location') {
        setPatientLocation({
          lat: data.latitude,
          lng: data.longitude
        });
      }
    };
    
    setWs(socket);
    
    // Fetch initial locations
    fetchLocations();
    
    return () => {
      if (socket) socket.close();
    };
  }, [appointmentId]);

  const fetchLocations = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Fetch patient location
      const patientRes = await fetch(`http://localhost:5000/api/patients/${patientId}/location`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const patientData = await patientRes.json();
      if (patientData.location) {
        setPatientLocation({
          lat: patientData.location.latitude,
          lng: patientData.location.longitude
        });
      }
      
      // Fetch doctor location
      const doctorRes = await fetch(`http://localhost:5000/api/doctors/${doctorId}/location`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const doctorData = await doctorRes.json();
      if (doctorData.location) {
        setDoctorLocation({
          lat: doctorData.location.latitude,
          lng: doctorData.location.longitude
        });
      }
    } catch (error) {
      console.error('Error fetching locations:', error);
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalContainer}>
        <div className={styles.modalHeader}>
          <div>
            <h2>📍 Live Location Tracking</h2>
            <p>Real-time doctor location tracking</p>
          </div>
          <button onClick={onClose} className={styles.closeBtn}>✕</button>
        </div>

        <div className={styles.mapContainer}>
          <FreeMap 
            doctorLocation={doctorLocation}
            patientLocation={patientLocation}
            showRoute={true}
          />
        </div>

        <div className={styles.trackingInfo}>
          <div className={styles.infoGrid}>
            <div className={styles.infoCard}>
              <div className={styles.infoIcon}>👨‍⚕️</div>
              <div>
                <div className={styles.infoLabel}>Doctor</div>
                <div className={styles.infoValue}>{doctorName || 'Dr. Meera Sharma'}</div>
                <div className={styles.infoStatus}>
                  {doctorLocation ? '🟢 On the way' : '⏳ Waiting'}
                </div>
              </div>
            </div>

            <div className={styles.infoCard}>
              <div className={styles.infoIcon}>🏠</div>
              <div>
                <div className={styles.infoLabel}>Patient</div>
                <div className={styles.infoValue}>{patientName || 'Patient'}</div>
                <div className={styles.infoStatus}>📍 Waiting at home</div>
              </div>
            </div>

            {distance && (
              <div className={styles.infoCard}>
                <div className={styles.infoIcon}>📍</div>
                <div>
                  <div className={styles.infoLabel}>Distance</div>
                  <div className={styles.infoValue}>{distance} km away</div>
                  <div className={styles.infoStatus}>Estimated arrival: {duration} min</div>
                </div>
              </div>
            )}

            <div className={styles.infoCard}>
              <div className={styles.infoIcon}>⏱️</div>
              <div>
                <div className={styles.infoLabel}>Last Update</div>
                <div className={styles.infoValue}>{lastUpdate.toLocaleTimeString()}</div>
                <div className={styles.infoStatus}>
                  <span className={styles.liveDot}></span>
                  Live
                </div>
              </div>
            </div>
          </div>

          <div className={styles.trackingControls}>
            <button className={styles.centerBtn} onClick={() => window.location.reload()}>
              🎯 Center Map
            </button>
            <button className={styles.refreshBtn} onClick={fetchLocations}>
              🔄 Refresh Location
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveTrackingModal;