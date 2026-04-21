import React, { useEffect, useRef, useState } from 'react';

const FreeMap = ({ doctorLocation, patientLocation, showRoute = false, animationProgress = 0 }) => {
  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const doctorMarkerRef = useRef(null);
  const patientMarkerRef = useRef(null);
  const routeRef = useRef(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Load Leaflet CSS and JS dynamically
  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);

    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.onload = () => {
      if (mapContainer.current && !mapRef.current) {
        // Default center (Bangalore)
        mapRef.current = L.map(mapContainer.current).setView([12.9716, 77.5946], 12);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; CartoDB',
          subdomains: 'abcd',
          maxZoom: 19
        }).addTo(mapRef.current);
        
        setMapLoaded(true);
      }
    };
    document.head.appendChild(script);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update markers
  useEffect(() => {
    if (!mapLoaded || !mapRef.current) return;

    // Patient marker (Home)
    if (patientLocation?.lat && patientLocation?.lng) {
      if (patientMarkerRef.current) {
        patientMarkerRef.current.remove();
      }
      
      const homeIcon = L.divIcon({
        html: '🏠',
        className: 'custom-marker',
        iconSize: [30, 30],
        popupAnchor: [0, -15]
      });
      
      patientMarkerRef.current = L.marker([patientLocation.lat, patientLocation.lng], { icon: homeIcon })
        .addTo(mapRef.current)
        .bindPopup('<b>📍 Your Location</b><br>Patient Home');
    }

    // Doctor marker (Car with animation)
    if (doctorLocation?.lat && doctorLocation?.lng) {
      if (doctorMarkerRef.current) {
        doctorMarkerRef.current.remove();
      }
      
      const carIcon = L.divIcon({
        html: `<div style="font-size: 32px; transform: rotate(${animationProgress * 360}deg); transition: transform 0.3s;">🚗</div>`,
        className: 'car-marker',
        iconSize: [40, 40],
        popupAnchor: [0, -20]
      });
      
      doctorMarkerRef.current = L.marker([doctorLocation.lat, doctorLocation.lng], { icon: carIcon })
        .addTo(mapRef.current)
        .bindPopup('<b>🚗 Doctor\'s Car</b><br>On the way to you');
    }

    // Fit bounds to show both locations
    if (doctorLocation && patientLocation) {
      const bounds = L.latLngBounds(
        [doctorLocation.lat, doctorLocation.lng],
        [patientLocation.lat, patientLocation.lng]
      );
      mapRef.current.fitBounds(bounds, { padding: [50, 50] });
    } else if (patientLocation) {
      mapRef.current.setView([patientLocation.lat, patientLocation.lng], 14);
    } else if (doctorLocation) {
      mapRef.current.setView([doctorLocation.lat, doctorLocation.lng], 14);
    }

  }, [doctorLocation, patientLocation, mapLoaded, animationProgress]);

  // Draw route
  useEffect(() => {
    if (!mapLoaded || !showRoute || !doctorLocation || !patientLocation) return;

    const drawRoute = async () => {
      try {
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${doctorLocation.lng},${doctorLocation.lat};${patientLocation.lng},${patientLocation.lat}?overview=full&geometries=geojson`
        );
        const data = await response.json();
        
        if (data.routes && data.routes[0]) {
          if (routeRef.current) {
            mapRef.current.removeLayer(routeRef.current);
          }
          
          routeRef.current = L.geoJSON(data.routes[0].geometry, {
            style: {
              color: '#3b82f6',
              weight: 4,
              opacity: 0.8,
              dashArray: '5, 10'
            }
          }).addTo(mapRef.current);
        }
      } catch (error) {
        console.error('Error drawing route:', error);
      }
    };

    drawRoute();

    return () => {
      if (routeRef.current) {
        mapRef.current.removeLayer(routeRef.current);
      }
    };
  }, [doctorLocation, patientLocation, showRoute, mapLoaded]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <div ref={mapContainer} style={{ width: '100%', height: '100%', borderRadius: '12px' }} />
      <style jsx>{`
        :global(.custom-marker) {
          font-size: 28px;
          filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.3));
          animation: bounce 1s infinite;
        }
        :global(.car-marker) {
          filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.3));
          transition: all 0.3s ease;
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
};

export default FreeMap;