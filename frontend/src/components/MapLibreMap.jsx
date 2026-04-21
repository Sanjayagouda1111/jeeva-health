// src/components/MapLibreMap.jsx
import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const MapLibreMap = ({ doctorLocation, patientLocation }) => {
  const mapContainer = useRef(null);
  const map = useRef(null);

  useEffect(() => {
    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://demotiles.maplibre.org/style.json', // Free tile server
      center: doctorLocation || patientLocation || [77.2090, 28.6139],
      zoom: 13
    });

    // Add markers
    if (patientLocation) {
      new maplibregl.Marker({ color: '#3b82f6' })
        .setLngLat([patientLocation[1], patientLocation[0]])
        .setPopup(new maplibregl.Popup().setHTML('<strong>🏠 Patient</strong>'))
        .addTo(map.current);
    }

    if (doctorLocation) {
      new maplibregl.Marker({ color: '#10b981' })
        .setLngLat([doctorLocation[1], doctorLocation[0]])
        .setPopup(new maplibregl.Popup().setHTML('<strong>👨‍⚕️ Doctor</strong>'))
        .addTo(map.current);
    }

    return () => map.current?.remove();
  }, [doctorLocation, patientLocation]);

  return <div ref={mapContainer} style={{ height: '400px', width: '100%', borderRadius: '12px' }} />;
};

export default MapLibreMap; 