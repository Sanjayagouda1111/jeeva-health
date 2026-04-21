import React, { useState, useEffect } from 'react';
import styles from './Emergency.module.css';

const Emergency = () => {
  const [location, setLocation] = useState(null);
  const [sending, setSending] = useState(false);
  const [showSOSModal, setShowSOSModal] = useState(false);
  const [emergencyType, setEmergencyType] = useState('medical');
  const [description, setDescription] = useState('');
  const [contactNumber, setContactNumber] = useState('');

  // Get user location on load
  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.error('Geolocation error:', error);
        }
      );
    }
  };

  const handleSOS = async () => {
    if (!contactNumber) {
      alert('Please enter your contact number');
      return;
    }

    setSending(true);
    
    try {
      // Try to send to backend if available
      const token = localStorage.getItem('token');
      if (token) {
        const response = await fetch('http://localhost:5000/api/emergency/trigger', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            type: emergencyType,
            description: description,
            location: location,
            contactNumber: contactNumber
          })
        });
        
        if (response.ok) {
          alert('🚨 SOS Alert Sent! Emergency services have been notified. Help is on the way.');
          setShowSOSModal(false);
          resetForm();
        } else {
          throw new Error('Failed to send');
        }
      } else {
        // Demo mode - simulate sending
        alert('🚨 SOS Alert Sent! (Demo Mode) Emergency services have been notified.\n\nPlease call emergency helpline: 108 for immediate assistance.');
        setShowSOSModal(false);
        resetForm();
      }
    } catch (error) {
      console.error('Error sending SOS:', error);
      alert('⚠️ Failed to send SOS. Please call emergency services directly: 108');
    } finally {
      setSending(false);
    }
  };

  const resetForm = () => {
    setEmergencyType('medical');
    setDescription('');
    setContactNumber('');
  };

  const callEmergency = (number) => {
    window.location.href = `tel:${number}`;
  };

  return (
    <div className={styles.emergencyPage}>
      {/* Emergency Header */}
      <div className={styles.emergencyHeader}>
        <div className={styles.emergencyIcon}>🚨</div>
        <h1>Emergency Services</h1>
        <p>24/7 Immediate Medical Assistance</p>
      </div>

      {/* Quick Emergency Numbers */}
      <div className={styles.emergencyNumbers}>
        <div className={styles.numberCard} onClick={() => callEmergency('108')}>
          <div className={styles.numberIcon}>🚑</div>
          <div className={styles.numberInfo}>
            <div className={styles.numberLabel}>Ambulance</div>
            <div className={styles.numberValue}>108</div>
          </div>
        </div>
        <div className={styles.numberCard} onClick={() => callEmergency('102')}>
          <div className={styles.numberIcon}>🏥</div>
          <div className={styles.numberInfo}>
            <div className={styles.numberLabel}>Medical Emergency</div>
            <div className={styles.numberValue}>102</div>
          </div>
        </div>
        <div className={styles.numberCard} onClick={() => callEmergency('100')}>
          <div className={styles.numberIcon}>👮</div>
          <div className={styles.numberInfo}>
            <div className={styles.numberLabel}>Police</div>
            <div className={styles.numberValue}>100</div>
          </div>
        </div>
        <div className={styles.numberCard} onClick={() => callEmergency('101')}>
          <div className={styles.numberIcon}>🔥</div>
          <div className={styles.numberInfo}>
            <div className={styles.numberLabel}>Fire</div>
            <div className={styles.numberValue}>101</div>
          </div>
        </div>
      </div>

      {/* Location Status */}
      <div className={styles.locationCard}>
        <div className={styles.locationHeader}>
          <span>📍</span>
          <h3>Your Current Location</h3>
        </div>
        {location ? (
          <div className={styles.locationInfo}>
            <p>Latitude: {location.lat?.toFixed(6)}</p>
            <p>Longitude: {location.lng?.toFixed(6)}</p>
            <button className={styles.refreshLocation} onClick={getCurrentLocation}>
              🔄 Refresh Location
            </button>
          </div>
        ) : (
          <div className={styles.locationLoading}>
            <div className={styles.loader}></div>
            <p>Getting your location...</p>
            <button onClick={getCurrentLocation}>Allow Location Access</button>
          </div>
        )}
      </div>

      {/* SOS Button */}
      <div className={styles.sosSection}>
        <button 
          className={styles.sosButton} 
          onClick={() => setShowSOSModal(true)}
        >
          <span>🚨</span>
          <span>SOS EMERGENCY</span>
          <span>🚨</span>
        </button>
        <p className={styles.sosNote}>Press for immediate medical assistance</p>
      </div>

      {/* Nearby Hospitals */}
      <div className={styles.nearbySection}>
        <h2>Nearby Hospitals</h2>
        <div className={styles.hospitalsList}>
          <div className={styles.hospitalCard}>
            <div className={styles.hospitalIcon}>🏥</div>
            <div className={styles.hospitalInfo}>
              <h4>Apollo Hospital</h4>
              <p>📍 2.5 km away</p>
              <p>⏰ 24/7 Emergency</p>
              <button className={styles.directionBtn}>Get Directions</button>
            </div>
          </div>
          <div className={styles.hospitalCard}>
            <div className={styles.hospitalIcon}>🏥</div>
            <div className={styles.hospitalInfo}>
              <h4>Fortis Hospital</h4>
              <p>📍 3.8 km away</p>
              <p>⏰ 24/7 Emergency</p>
              <button className={styles.directionBtn}>Get Directions</button>
            </div>
          </div>
          <div className={styles.hospitalCard}>
            <div className={styles.hospitalIcon}>🏥</div>
            <div className={styles.hospitalInfo}>
              <h4>Manipal Hospital</h4>
              <p>📍 4.2 km away</p>
              <p>⏰ 24/7 Emergency</p>
              <button className={styles.directionBtn}>Get Directions</button>
            </div>
          </div>
        </div>
      </div>

      {/* Emergency Instructions */}
      <div className={styles.instructionsSection}>
        <h3>📋 Emergency Instructions</h3>
        <ul>
          <li>Stay calm and assess the situation</li>
          <li>Call emergency services immediately</li>
          <li>Provide clear location information</li>
          <li>Do not move the patient unless necessary</li>
          <li>Keep emergency contacts handy</li>
        </ul>
      </div>

      {/* SOS Modal */}
      {showSOSModal && (
        <div className={styles.modalOverlay} onClick={() => setShowSOSModal(false)}>
          <div className={styles.sosModal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>🚨 SOS Emergency Alert</h2>
              <button className={styles.closeModal} onClick={() => setShowSOSModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label>Emergency Type</label>
                <select value={emergencyType} onChange={(e) => setEmergencyType(e.target.value)}>
                  <option value="medical">Medical Emergency</option>
                  <option value="accident">Accident</option>
                  <option value="cardiac">Cardiac Emergency</option>
                  <option value="stroke">Stroke</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>Description</label>
                <textarea 
                  placeholder="Describe the emergency situation..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows="3"
                />
              </div>
              <div className={styles.formGroup}>
                <label>Contact Number</label>
                <input 
                  type="tel" 
                  placeholder="Your contact number"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                />
              </div>
              {location && (
                <div className={styles.locationPreview}>
                  <p><strong>📍 Your Location:</strong></p>
                  <p>Lat: {location.lat.toFixed(6)}</p>
                  <p>Lng: {location.lng.toFixed(6)}</p>
                </div>
              )}
              <div className={styles.warningBox}>
                <span>⚠️</span>
                <p>This is a real emergency alert. Only use in genuine emergencies.</p>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowSOSModal(false)}>Cancel</button>
              <button className={styles.sendSOSBtn} onClick={handleSOS} disabled={sending}>
                {sending ? 'Sending...' : 'Send SOS Alert'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Emergency;