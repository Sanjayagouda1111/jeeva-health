// src/components/LocationIQMap.jsx
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

const LOCATIONIQ_TOKEN = 'your_free_token_here'; // Get from locationiq.com

const LocationIQMap = ({ doctorLocation, patientLocation }) => {
  const mapRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current) return;

    const map = L.map(mapRef.current).setView(
      doctorLocation || patientLocation || [28.6139, 77.2090], 
      13
    );

    // Use LocationIQ tiles (free)
    L.tileLayer(`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, {
      attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Add markers
    if (patientLocation) {
      L.marker(patientLocation)
        .bindPopup('<strong>🏠 Patient Location</strong>')
        .addTo(map);
    }

    if (doctorLocation) {
      L.marker(doctorLocation)
        .bindPopup('<strong>👨‍⚕️ Doctor Location</strong>')
        .addTo(map);
    }

    return () => map.remove();
  }, [doctorLocation, patientLocation]);

  return <div ref={mapRef} style={{ height: '400px', width: '100%', borderRadius: '12px' }} />;
};

export default LocationIQMap;