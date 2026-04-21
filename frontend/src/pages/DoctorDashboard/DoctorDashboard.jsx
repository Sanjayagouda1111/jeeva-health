import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import styles from './DoctorDashboard.module.css';

const DoctorDashboard = () => {
  const { user, logout, loading: authLoading } = useAuth();
  
  // UI States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  
  // Modal States
  const [showTimeSlotModal, setShowTimeSlotModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [showLiveTracking, setShowLiveTracking] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showEarningsModal, setShowEarningsModal] = useState(false);
  
  // Data States
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [proposedDateTime, setProposedDateTime] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [trackingAppointment, setTrackingAppointment] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [patientLocation, setPatientLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [duration, setDuration] = useState(null);
  const [animationProgress, setAnimationProgress] = useState(0);
  const [arrivalTime, setArrivalTime] = useState(null);
  const [map, setMap] = useState(null);
  const [directionsRenderer, setDirectionsRenderer] = useState(null);
  const [marker, setMarker] = useState(null);
  
  // Available Requests State (Uber-like)
  const [availableRequests, setAvailableRequests] = useState([]);
  
  // Appointment Lists
  const [assignedPatients, setAssignedPatients] = useState([]);
  const [confirmedAppointments, setConfirmedAppointments] = useState([]);
  const [ongoingAppointments, setOngoingAppointments] = useState([]);
  const [completedVisits, setCompletedVisits] = useState([]);
  const [pendingFeedbacks, setPendingFeedbacks] = useState([]);
  const [cancelledAppointments, setCancelledAppointments] = useState([]);
  
  // Financial Stats
  const [earnings, setEarnings] = useState(0);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [weeklyEarnings, setWeeklyEarnings] = useState(0);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  const [pendingPayments, setPendingPayments] = useState(0);
  
  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  
  // Analytics
  const [analytics, setAnalytics] = useState({
    totalPatients: 0,
    avgRating: 0,
    completionRate: 0,
    responseTime: 0,
    totalVisits: 0,
    thisMonthVisits: 0
  });
  
  // Today's Schedule
  const [todaySchedule, setTodaySchedule] = useState([]);
  
  // Prescription Form
  const [prescriptionData, setPrescriptionData] = useState({
    medicines: [{ name: '', dosage: '', duration: '', timing: '', instructions: '' }],
    notes: '',
    followUpDate: '',
    diagnosis: '',
    advice: ''
  });
  
  // Refs
  const socketRef = useRef(null);
  const locationIntervalRef = useRef(null);
  const refreshIntervalRef = useRef(null);
  const animationIntervalRef = useRef(null);
  const mapContainerRef = useRef(null);
  const googleMapsLoadedRef = useRef(false);
  
  // Helper Functions
  const addNotification = useCallback((title, message, type = 'info') => {
    const newNotification = {
      id: Date.now(),
      title,
      message,
      type,
      icon: type === 'success' ? '✅' : type === 'error' ? '❌' : type === 'warning' ? '⚠️' : '📢',
      time: 'Just now',
      read: false,
      timestamp: new Date().toISOString()
    };
    setNotifications(prev => [newNotification, ...prev]);
    setUnreadCount(prev => prev + 1);
    
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== newNotification.id));
    }, 5000);
  }, []);
  
  // Calculate Distance between two points
  const calculateDistance = useCallback((lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }, []);
  
  // Load Google Maps
  const loadGoogleMaps = useCallback(() => {
    if (googleMapsLoadedRef.current) return;
    
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=YOUR_API_KEY&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      googleMapsLoadedRef.current = true;
      initMap();
    };
    document.head.appendChild(script);
  }, []);
  
  // Initialize Map
  const initMap = useCallback(() => {
    if (!mapContainerRef.current || !window.google) return;
    
    const mapInstance = new window.google.maps.Map(mapContainerRef.current, {
      center: { lat: 12.9716, lng: 77.5946 },
      zoom: 13,
      styles: [
        {
          featureType: 'poi',
          elementType: 'labels',
          stylers: [{ visibility: 'off' }]
        }
      ]
    });
    
    const directions = new window.google.maps.DirectionsRenderer({
      map: mapInstance,
      suppressMarkers: false,
      polylineOptions: {
        strokeColor: '#3b82f6',
        strokeWeight: 4,
        strokeOpacity: 0.8
      }
    });
    
    setMap(mapInstance);
    setDirectionsRenderer(directions);
  }, []);
  
  // Update route and car position on map
  const updateMapRoute = useCallback(() => {
    if (!map || !directionsRenderer || !currentLocation || !patientLocation) return;
    
    const directionsService = new window.google.maps.DirectionsService();
    
    directionsService.route(
      {
        origin: { lat: currentLocation.lat, lng: currentLocation.lng },
        destination: { lat: patientLocation.lat, lng: patientLocation.lng },
        travelMode: window.google.maps.TravelMode.DRIVING
      },
      (result, status) => {
        if (status === 'OK') {
          directionsRenderer.setDirections(result);
          
          if (result.routes[0] && result.routes[0].legs[0]) {
            const durationMinutes = Math.ceil(result.routes[0].legs[0].duration.value / 60);
            setDuration(durationMinutes);
            const arrival = new Date();
            arrival.setMinutes(arrival.getMinutes() + durationMinutes);
            setArrivalTime(arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
          }
        }
      }
    );
    
    if (marker) marker.setMap(null);
    
    const carIcon = {
      url: 'https://maps.google.com/mapfiles/kml/pal4/icon61.png',
      scaledSize: new window.google.maps.Size(40, 40),
      origin: new window.google.maps.Point(0, 0),
      anchor: new window.google.maps.Point(20, 20)
    };
    
    const newMarker = new window.google.maps.Marker({
      position: { lat: currentLocation.lat, lng: currentLocation.lng },
      map: map,
      icon: carIcon,
      title: 'Your Car'
    });
    
    setMarker(newMarker);
    
    const bounds = new window.google.maps.LatLngBounds();
    bounds.extend({ lat: currentLocation.lat, lng: currentLocation.lng });
    bounds.extend({ lat: patientLocation.lat, lng: patientLocation.lng });
    map.fitBounds(bounds);
    
  }, [map, directionsRenderer, currentLocation, patientLocation, marker]);
  
  // Animate car movement smoothly
  const animateCarMovement = useCallback((startLoc, endLoc) => {
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
    }
    
    let progress = 0;
    const steps = 60;
    let step = 0;
    
    animationIntervalRef.current = setInterval(() => {
      step++;
      progress = step / steps;
      
      if (progress >= 1) {
        clearInterval(animationIntervalRef.current);
        setCurrentLocation(endLoc);
        setAnimationProgress(1);
      } else {
        const interpolatedLat = startLoc.lat + (endLoc.lat - startLoc.lat) * progress;
        const interpolatedLng = startLoc.lng + (endLoc.lng - startLoc.lng) * progress;
        setCurrentLocation({ lat: interpolatedLat, lng: interpolatedLng });
        setAnimationProgress(progress);
      }
    }, 50);
  }, []);
  
  // Load Doctor Data
  const loadDoctorData = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !user?.id) {
        setLoading(false);
        return;
      }

      const response = await fetch(`http://localhost:5000/api/appointments?doctorId=${user.id}`, {
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const data = await response.json();
      const allAppointments = data.data || [];

      const today = new Date().toDateString();

      const assigned = allAppointments.filter(a => a.status === 'ASSIGNED');
      const confirmed = allAppointments.filter(a => a.status === 'CONFIRMED' && a.proposedSlot && new Date(a.proposedSlot).toDateString() === today);
      const ongoing = allAppointments.filter(a => a.status === 'ONGOING');
      const completed = allAppointments.filter(a => a.status === 'COMPLETED' && a.feedback);
      const pendingFeedback = allAppointments.filter(a => a.status === 'COMPLETED' && !a.feedback);
      const cancelled = allAppointments.filter(a => a.status === 'CANCELLED');

      setAssignedPatients(assigned);
      setConfirmedAppointments(confirmed);
      setOngoingAppointments(ongoing);
      setCompletedVisits(completed);
      setPendingFeedbacks(pendingFeedback);
      setCancelledAppointments(cancelled);

      const totalEarned = [...completed, ...pendingFeedback].reduce((sum, a) => sum + (parseFloat(a.amount) || 500), 0);
      setEarnings(totalEarned);
      
      const todayCompleted = [...completed, ...pendingFeedback].filter(a => {
        const updateDate = a.updatedAt ? new Date(a.updatedAt).toDateString() : '';
        return updateDate === today;
      });
      const todayTotal = todayCompleted.reduce((sum, a) => sum + (parseFloat(a.amount) || 500), 0);
      setTodayEarnings(todayTotal);
      
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const weeklyCompleted = [...completed, ...pendingFeedback].filter(a => {
        const updateDate = a.updatedAt ? new Date(a.updatedAt) : null;
        return updateDate && updateDate >= weekAgo;
      });
      setWeeklyEarnings(weeklyCompleted.reduce((sum, a) => sum + (parseFloat(a.amount) || 500), 0));
      
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      const monthlyCompleted = [...completed, ...pendingFeedback].filter(a => {
        const updateDate = a.updatedAt ? new Date(a.updatedAt) : null;
        return updateDate && updateDate >= monthAgo;
      });
      setMonthlyEarnings(monthlyCompleted.reduce((sum, a) => sum + (parseFloat(a.amount) || 500), 0));

      const totalPatients = completed.length + pendingFeedback.length;
      const totalRatings = allAppointments.filter(a => a.rating).length;
      const avgRating = totalRatings > 0 
        ? (allAppointments.filter(a => a.rating).reduce((sum, a) => sum + (a.rating || 0), 0) / totalRatings).toFixed(1)
        : 0;
      const completionRate = allAppointments.length > 0 
        ? Math.round(((completed.length + pendingFeedback.length) / allAppointments.length) * 100) : 0;
      
      setAnalytics({
        totalPatients,
        avgRating,
        completionRate,
        responseTime: 0,
        totalVisits: completed.length + pendingFeedback.length,
        thisMonthVisits: allAppointments.filter(a => {
          const updateDate = a.updatedAt ? new Date(a.updatedAt) : null;
          return updateDate && updateDate.getMonth() === new Date().getMonth();
        }).length
      });

    } catch (error) {
      console.error('Error loading doctor data:', error);
      addNotification('Error', 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  }, [user?.id, addNotification]);
  
  // Load Today's Schedule
  const loadTodaySchedule = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !user?.id) return;

      const response = await fetch(`http://localhost:5000/api/appointments?doctorId=${user.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      const allApps = data.data || [];
      
      const todayApps = allApps.filter(app => {
        if (app.proposedSlot && app.status !== 'CANCELLED' && app.status !== 'COMPLETED') {
          const slotDate = new Date(app.proposedSlot);
          const today = new Date();
          return slotDate.toDateString() === today.toDateString();
        }
        return false;
      }).sort((a, b) => new Date(a.proposedSlot) - new Date(b.proposedSlot));
      
      setTodaySchedule(todayApps);
    } catch (error) {
      console.error('Error loading schedule:', error);
    }
  }, [user?.id]);
  
  // Fetch available patient requests (Uber-like)
  const fetchAvailableRequests = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/doctors/available-requests', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setAvailableRequests(data.data);
        console.log('📋 Available requests:', data.data.length);
      }
    } catch (error) {
      console.error('Error fetching available requests:', error);
    }
  }, []);
  
  // Accept a patient request
  const acceptRequest = async (request) => {
    if (window.confirm(`Accept request from ${request.patientName}?`)) {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/appointments/${request.id}/accept`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          }
        });
        
        const data = await response.json();
        if (data.success) {
          alert('✅ Request accepted! Please propose a time slot.');
          fetchAvailableRequests();
          loadDoctorData();
          addNotification('Request Accepted', `You accepted ${request.patientName}'s request`, 'success');
        } else {
          alert(data.message || 'Failed to accept request');
        }
      } catch (error) {
        console.error('Error accepting request:', error);
        alert('Error accepting request');
      }
    }
  };
  
  // Decline a patient request
  const declineRequest = async (request) => {
    const reason = prompt('Why are you declining this request? (Optional)');
    try {
      const token = localStorage.getItem('token');
      await fetch(`http://localhost:5000/api/appointments/${request.id}/decline`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reason: reason || 'Not specified' })
      });
      
      alert('Request declined');
      fetchAvailableRequests();
    } catch (error) {
      console.error('Error declining request:', error);
    }
  };
  
  // Get Patient Location
  const getPatientLocation = useCallback(async (patientId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/patients/location/${patientId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.location && data.location.latitude) {
        return { lat: data.location.latitude, lng: data.location.longitude };
      }
    } catch (error) {
      console.error('Error getting patient location:', error);
    }
    return null;
  }, []);
  
  // Send Current Location to Backend
  const sendCurrentLocation = useCallback(async (appointmentId, location) => {
    try {
      const token = localStorage.getItem('token');
      await fetch('http://localhost:5000/api/doctors/location', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          latitude: location.lat,
          longitude: location.lng,
          appointmentId
        })
      });
    } catch (error) {
      console.error('Error sending location:', error);
    }
  }, []);
  
  // Start Live Location Tracking with Google Maps
  const startLocationTracking = useCallback(async (appointmentId, patientId) => {
    const patientLoc = await getPatientLocation(patientId);
    if (!patientLoc) {
      addNotification('Error', 'Could not get patient location', 'error');
      return;
    }
    
    setPatientLocation(patientLoc);
    loadGoogleMaps();
    
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const doctorLoc = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        
        setCurrentLocation(doctorLoc);
        
        const dist = calculateDistance(doctorLoc.lat, doctorLoc.lng, patientLoc.lat, patientLoc.lng);
        setDistance(dist.toFixed(1));
        setDuration(Math.ceil(dist * 5));
        
        const arrival = new Date();
        arrival.setMinutes(arrival.getMinutes() + Math.ceil(dist * 5));
        setArrivalTime(arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        
        await sendCurrentLocation(appointmentId, doctorLoc);
        
        if (locationIntervalRef.current) {
          clearInterval(locationIntervalRef.current);
        }
        
        locationIntervalRef.current = setInterval(() => {
          navigator.geolocation.getCurrentPosition(async (newPosition) => {
            const newLoc = {
              lat: newPosition.coords.latitude,
              lng: newPosition.coords.longitude
            };
            
            if (currentLocation) {
              animateCarMovement(currentLocation, newLoc);
            } else {
              setCurrentLocation(newLoc);
            }
            
            await sendCurrentLocation(appointmentId, newLoc);
            
            const newDist = calculateDistance(newLoc.lat, newLoc.lng, patientLoc.lat, patientLoc.lng);
            setDistance(newDist.toFixed(1));
            
            const minutesLeft = Math.ceil(newDist * 5);
            setDuration(minutesLeft);
            const newArrival = new Date();
            newArrival.setMinutes(newArrival.getMinutes() + minutesLeft);
            setArrivalTime(newArrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            
            if (newDist < 0.1) {
              addNotification('Arrived', 'You have arrived at patient\'s location', 'success');
              if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
            }
          }, (error) => {
            console.error('Geolocation error:', error);
          }, {
            enableHighAccuracy: true,
            timeout: 5000,
            maximumAge: 0
          });
        }, 3000);
        
      }, (error) => {
        console.error('Geolocation error:', error);
        addNotification('Error', 'Could not get your location. Please enable GPS.', 'error');
      }, {
        enableHighAccuracy: true,
        timeout: 5000
      });
    }
  }, [getPatientLocation, calculateDistance, sendCurrentLocation, addNotification, loadGoogleMaps, animateCarMovement, currentLocation]);
  
  // Update map when locations change
  useEffect(() => {
    if (showLiveTracking && currentLocation && patientLocation && map) {
      updateMapRoute();
    }
  }, [currentLocation, patientLocation, map, showLiveTracking, updateMapRoute]);
  
  // Stop Location Tracking
  const stopLocationTracking = useCallback(() => {
    if (locationIntervalRef.current) {
      clearInterval(locationIntervalRef.current);
      locationIntervalRef.current = null;
    }
    if (animationIntervalRef.current) {
      clearInterval(animationIntervalRef.current);
      animationIntervalRef.current = null;
    }
    setShowLiveTracking(false);
    setTrackingAppointment(null);
    setCurrentLocation(null);
    setPatientLocation(null);
    setDistance(null);
    setDuration(null);
    setAnimationProgress(0);
    setArrivalTime(null);
    if (marker) marker.setMap(null);
    if (directionsRenderer) directionsRenderer.setMap(null);
  }, [marker, directionsRenderer]);
  
  // Start Visit with Tracking
  const startVisit = async (appointment) => {
    if (window.confirm(`Start your journey to ${appointment.patientName}'s location?\n\nYour location will be shared with the patient for real-time tracking on Google Maps.`)) {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/appointments/${appointment.id}/start-visit`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          }
        });

        const data = await response.json();
        if (data.success) {
          alert('✅ Visit started! Sharing location with patient.');
          setTrackingAppointment(appointment);
          setShowLiveTracking(true);
          await startLocationTracking(appointment.id, appointment.patientId);
          loadDoctorData();
          addNotification('Visit Started', `On the way to ${appointment.patientName}`, 'success');
        } else {
          alert('Failed to start visit: ' + (data.message || 'Unknown error'));
        }
      } catch (error) {
        console.error('Error starting visit:', error);
        alert('Error starting visit');
      }
    }
  };
  
  // Propose Time Slot
  const proposeTimeSlot = async () => {
    if (!proposedDateTime) {
      alert('Please select date and time');
      return;
    }
    
    const selectedDate = new Date(proposedDateTime);
    if (selectedDate < new Date()) {
      alert('Please select a future date and time');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/propose-slot`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ proposedSlot: proposedDateTime })
      });

      const data = await response.json();
      if (data.success) {
        alert('✅ Time slot proposed successfully!');
        addNotification('Slot Proposed', `Time slot proposed for ${selectedAppointment.patientName}`, 'success');
        setShowTimeSlotModal(false);
        setSelectedAppointment(null);
        setProposedDateTime('');
        loadDoctorData();
        loadTodaySchedule();
      } else {
        alert('Failed: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error proposing slot:', error);
      alert('Error proposing time slot');
    }
  };
  
  // Add Medicine
  const addMedicine = () => {
    setPrescriptionData({
      ...prescriptionData,
      medicines: [...prescriptionData.medicines, { name: '', dosage: '', duration: '', timing: '', instructions: '' }]
    });
  };
  
  // Remove Medicine
  const removeMedicine = (index) => {
    const newMedicines = prescriptionData.medicines.filter((_, i) => i !== index);
    setPrescriptionData({ ...prescriptionData, medicines: newMedicines });
  };
  
  // Update Medicine
  const updateMedicine = (index, field, value) => {
    const newMedicines = [...prescriptionData.medicines];
    newMedicines[index][field] = value;
    setPrescriptionData({ ...prescriptionData, medicines: newMedicines });
  };
  
  // Complete Visit
  const completeVisit = async (appointment) => {
    setSelectedAppointment(appointment);
    setShowPrescriptionModal(true);
  };
  
  // Submit Prescription
  const submitPrescriptionAndComplete = async () => {
    if (prescriptionData.medicines.length === 0 || !prescriptionData.medicines[0].name) {
      alert('Please add at least one medicine');
      return;
    }
    
    if (!prescriptionData.diagnosis) {
      alert('Please provide a diagnosis');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/complete-visit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          prescription: prescriptionData,
          diagnosis: prescriptionData.diagnosis,
          notes: prescriptionData.notes,
          advice: prescriptionData.advice,
          followUpDate: prescriptionData.followUpDate
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('✅ Visit completed! Prescription sent to patient.');
        addNotification('Visit Completed', `Visit completed for ${selectedAppointment.patientName}`, 'success');
        setShowPrescriptionModal(false);
        setPrescriptionData({
          medicines: [{ name: '', dosage: '', duration: '', timing: '', instructions: '' }],
          notes: '',
          followUpDate: '',
          diagnosis: '',
          advice: ''
        });
        stopLocationTracking();
        loadDoctorData();
        loadTodaySchedule();
      } else {
        alert('Failed to complete visit: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error completing visit:', error);
      alert('Error completing visit');
    }
  };
  
  // Cancel Appointment
  const cancelAppointment = async () => {
    if (!cancelReason) {
      alert('Please provide a reason for cancellation');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/cancel`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ 
          reason: cancelReason, 
          cancelledBy: 'doctor' 
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('❌ Appointment cancelled successfully');
        addNotification('Appointment Cancelled', `Cancelled appointment for ${selectedAppointment.patientName}`, 'warning');
        setShowCancelModal(false);
        setCancelReason('');
        setSelectedAppointment(null);
        loadDoctorData();
        loadTodaySchedule();
      } else {
        alert('Cancellation failed: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      alert('Error cancelling appointment');
    }
  };
  
  // Toggle Availability
  const toggleAvailability = async () => {
    const newStatus = !isAvailable;
    setIsAvailable(newStatus);
    addNotification('Status Updated', `You are now ${newStatus ? 'Available' : 'Unavailable'} for new patients`, newStatus ? 'success' : 'warning');
    
    try {
      const token = localStorage.getItem('token');
      await fetch('http://localhost:5000/api/doctors/availability', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isAvailable: newStatus })
      });
    } catch (error) {
      console.error('Error updating availability:', error);
    }
  };
  
  // Mark Notification as Read
  const markNotificationAsRead = (notificationId) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === notificationId ? { ...notif, read: true } : notif
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };
  
  // Get Status Badge
  const getStatusBadge = (status) => {
    const statusMap = {
      'ASSIGNED': { text: 'Awaiting Slot', icon: '⏳', color: '#f59e0b', bg: '#fef3c7', action: 'propose' },
      'CONFIRMED': { text: 'Confirmed', icon: '✅', color: '#10b981', bg: '#d1fae5', action: 'start' },
      'ONGOING': { text: 'On the Way', icon: '🚗', color: '#3b82f6', bg: '#dbeafe', action: 'track' },
      'COMPLETED': { text: 'Completed', icon: '🏥', color: '#059669', bg: '#d1fae5', action: 'view' },
      'CANCELLED': { text: 'Cancelled', icon: '❌', color: '#ef4444', bg: '#fee2e2', action: null }
    };
    return statusMap[status] || { text: status, icon: '📋', color: '#6b7280', bg: '#f3f4f6', action: null };
  };
  
  // WebSocket Connection
  useEffect(() => {
    if (authLoading || !user?.id) return;
    
    const token = localStorage.getItem('token');
    if (!token) return;
    
    const ws = new WebSocket('ws://localhost:5000');
    
    ws.onopen = () => {
      console.log('🔌 Doctor WebSocket connected');
      ws.send(JSON.stringify({ type: 'register', userId: user.id.toString() }));
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📨 WebSocket message:', data.type);
      
      switch(data.type) {
        case 'NEW_PATIENT_REQUEST':
          addNotification('📋 New Patient Request', `${data.patientName} needs help - ${data.distance}km away`, 'info');
          fetchAvailableRequests();
          break;
        case 'NEW_ASSIGNMENT':
          addNotification('New Patient Assigned', `${data.patientName} has been assigned to you. Propose a time slot.`, 'success');
          loadDoctorData();
          break;
        case 'PAYMENT_CONFIRMED':
          addNotification('Payment Received', `Payment of ₹${data.amount} received from ${data.patientName}`, 'success');
          loadDoctorData();
          break;
        case 'SLOT_ACCEPTED':
          addNotification('Slot Accepted', `${data.patientName} has accepted your proposed slot`, 'success');
          loadDoctorData();
          loadTodaySchedule();
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    };
    
    ws.onerror = (error) => console.error('WebSocket error:', error);
    socketRef.current = ws;
    
    return () => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.close();
      }
    };
  }, [user?.id, authLoading, addNotification, loadDoctorData, loadTodaySchedule, fetchAvailableRequests]);
  
  // Initial Data Loading
  useEffect(() => {
    if (authLoading) return;
    
    const loadData = async () => {
      setLoading(true);
      await loadDoctorData();
      await loadTodaySchedule();
      await fetchAvailableRequests();
      setLoading(false);
    };
    
    loadData();
    
    refreshIntervalRef.current = setInterval(() => {
      if (localStorage.getItem('token') && user?.id) {
        loadDoctorData();
        loadTodaySchedule();
        fetchAvailableRequests();
      }
    }, 30000);
    
    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
      if (animationIntervalRef.current) clearInterval(animationIntervalRef.current);
    };
  }, [authLoading, loadDoctorData, loadTodaySchedule, fetchAvailableRequests, user?.id]);
  
  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.loadingSpinner}></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }
  
  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>🏥</div>
          <div className={styles.logoText}>Doctor Portal</div>
        </div>
        
        <nav className={styles.nav}>
          <button className={`${styles.navItem} ${activeTab === 'dashboard' ? styles.active : ''}`} onClick={() => setActiveTab('dashboard')}>
            <span className={styles.navIcon}>📊</span> Dashboard
          </button>
          <button className={`${styles.navItem} ${activeTab === 'requests' ? styles.active : ''}`} onClick={() => setActiveTab('requests')}>
            <span className={styles.navIcon}>📋</span> Available Requests
            {availableRequests.length > 0 && <span className={styles.navBadge}>{availableRequests.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'assigned' ? styles.active : ''}`} onClick={() => setActiveTab('assigned')}>
            <span className={styles.navIcon}>👥</span> Assigned Patients
            {assignedPatients.length > 0 && <span className={styles.navBadge}>{assignedPatients.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'confirmed' ? styles.active : ''}`} onClick={() => setActiveTab('confirmed')}>
            <span className={styles.navIcon}>✅</span> Confirmed Visits
            {(confirmedAppointments.length + ongoingAppointments.length) > 0 && 
              <span className={styles.navBadge}>{confirmedAppointments.length + ongoingAppointments.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'schedule' ? styles.active : ''}`} onClick={() => setActiveTab('schedule')}>
            <span className={styles.navIcon}>📅</span> Today's Schedule
            {todaySchedule.length > 0 && <span className={styles.navBadge}>{todaySchedule.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'history' ? styles.active : ''}`} onClick={() => setActiveTab('history')}>
            <span className={styles.navIcon}>📋</span> History & Feedback
          </button>
          <button className={`${styles.navItem} ${activeTab === 'earnings' ? styles.active : ''}`} onClick={() => setActiveTab('earnings')}>
            <span className={styles.navIcon}>💰</span> Earnings
          </button>
          <button className={styles.navItem} onClick={logout}>
            <span className={styles.navIcon}>🚪</span> Logout
          </button>
        </nav>
        
        <div className={styles.doctorProfile}>
          <img src={`https://ui-avatars.com/api/?name=${user?.name}&background=0d9488&color=fff`} alt="Doctor" />
          <div className={styles.doctorInfo}>
            <div className={styles.doctorName}>Dr. {user?.name}</div>
            <div className={styles.doctorSpecialty}>{user?.specialization || 'General Physician'}</div>
            <button className={styles.availabilityToggle} onClick={toggleAvailability}>
              <span className={isAvailable ? styles.availableDot : styles.unavailableDot}></span>
              {isAvailable ? 'Available' : 'Unavailable'}
            </button>
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <main className={styles.main}>
        {/* Header */}
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <h1>Welcome back, Dr. {user?.name}</h1>
            <p className={styles.date}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.notificationBell} onClick={() => setShowNotifications(!showNotifications)}>
              <span className={styles.bellIcon}>🔔</span>
              {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
            </div>
            <div className={styles.earningsBadge} onClick={() => setShowEarningsModal(true)}>
              <span className={styles.earningsLabel}>Today's Earnings</span>
              <span className={styles.earningsAmount}>₹{todayEarnings.toLocaleString()}</span>
            </div>
          </div>
          
          {/* Notifications Dropdown */}
          {showNotifications && (
            <div className={styles.notificationDropdown}>
              <div className={styles.notificationHeader}>
                <h4>Notifications</h4>
                <button onClick={() => {
                  setNotifications([]);
                  setUnreadCount(0);
                }}>Clear All</button>
              </div>
              {notifications.length === 0 ? (
                <div className={styles.emptyNotifications}>No notifications</div>
              ) : (
                notifications.map(notif => (
                  <div 
                    key={notif.id} 
                    className={`${styles.notificationItem} ${!notif.read ? styles.unread : ''}`}
                    onClick={() => markNotificationAsRead(notif.id)}
                  >
                    <div className={styles.notificationIcon}>{notif.icon}</div>
                    <div className={styles.notificationContent}>
                      <div className={styles.notificationTitle}>{notif.title}</div>
                      <div className={styles.notificationMessage}>{notif.message}</div>
                      <div className={styles.notificationTime}>{notif.time}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </header>
        
        {/* Stats Cards */}
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>👥</div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{assignedPatients.length + confirmedAppointments.length + ongoingAppointments.length}</div>
              <div className={styles.statLabel}>Active Patients</div>
              <div className={styles.statSub}>{assignedPatients.length} waiting for slot</div>
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>✅</div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{confirmedAppointments.length + ongoingAppointments.length}</div>
              <div className={styles.statLabel}>Today's Visits</div>
              <div className={styles.statSub}>{confirmedAppointments.length} confirmed, {ongoingAppointments.length} ongoing</div>
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>⭐</div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>{analytics.avgRating || 0}</div>
              <div className={styles.statLabel}>Rating</div>
              <div className={styles.statSub}>From {analytics.totalPatients} patients</div>
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>💰</div>
            <div className={styles.statInfo}>
              <div className={styles.statValue}>₹{todayEarnings.toLocaleString()}</div>
              <div className={styles.statLabel}>Today's Earnings</div>
              <div className={styles.statSub}>Total: ₹{earnings.toLocaleString()}</div>
            </div>
          </div>
        </div>
        
        {/* Quick Actions */}
        <div className={styles.quickActionsSection}>
          <h3>⚡ Quick Actions</h3>
          <div className={styles.quickActions}>
            <button onClick={() => setActiveTab('requests')} className={styles.actionBtn}>
              📋 Available Requests ({availableRequests.length})
            </button>
            <button onClick={() => setActiveTab('assigned')} className={styles.actionBtn}>
              📅 Propose Slots ({assignedPatients.length})
            </button>
            <button onClick={() => setActiveTab('confirmed')} className={styles.actionBtn}>
              🚗 Start Visits ({confirmedAppointments.length})
            </button>
            <button onClick={toggleAvailability} className={`${styles.actionBtn} ${!isAvailable ? styles.offline : ''}`}>
              {isAvailable ? '🔴 Go Offline' : '🟢 Go Online'}
            </button>
          </div>
        </div>
        
        {/* Available Requests Tab (Uber-like) */}
        {activeTab === 'requests' && (
          <div className={styles.sectionCard}>
            <h2>📋 Available Patient Requests Near You</h2>
            {availableRequests.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No pending requests nearby. Check back later!</p>
              </div>
            ) : (
              <div className={styles.requestsGrid}>
                {availableRequests.map(req => (
                  <div key={req.id} className={styles.requestCard}>
                    <div className={styles.requestHeader}>
                      <span className={req.emergency ? styles.emergencyBadge : styles.normalBadge}>
                        {req.emergency ? '🚨 EMERGENCY' : '📋 Regular'}
                      </span>
                      <span className={styles.distanceBadge}>{req.distance} km away</span>
                    </div>
                    <div className={styles.requestBody}>
                      <h3>{req.patientName}</h3>
                      <p><strong>Disease:</strong> {req.disease}</p>
                      <p><strong>Symptoms:</strong> {req.symptoms || 'Not specified'}</p>
                      <p><strong>Address:</strong> {req.patientAddress}</p>
                      <p><strong>Phone:</strong> {req.patientPhone}</p>
                      <p><strong>Requested:</strong> {new Date(req.createdAt).toLocaleString()}</p>
                    </div>
                    <div className={styles.requestActions}>
                      <button className={styles.acceptBtn} onClick={() => acceptRequest(req)}>
                        ✅ Accept Request
                      </button>
                      <button className={styles.declineBtn} onClick={() => declineRequest(req)}>
                        ❌ Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        
        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <>
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <h3>📅 Today's Schedule</h3>
                <button onClick={() => setActiveTab('schedule')}>View All →</button>
              </div>
              {todaySchedule.length === 0 ? (
                <div className={styles.emptyState}>No appointments scheduled for today</div>
              ) : (
                todaySchedule.slice(0, 3).map(app => (
                  <div key={app.id} className={styles.scheduleItem}>
                    <div className={styles.scheduleTime}>
                      {app.proposedSlot ? new Date(app.proposedSlot).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBD'}
                    </div>
                    <div className={styles.scheduleInfo}>
                      <div className={styles.schedulePatient}>{app.patientName}</div>
                      <div className={styles.scheduleDisease}>{app.disease}</div>
                    </div>
                    <div className={styles.scheduleStatus}>
                      <span className={styles.statusChip} style={{ background: '#dbeafe', color: '#3b82f6' }}>
                        {app.status === 'CONFIRMED' ? 'Confirmed' : app.status === 'ONGOING' ? 'Ongoing' : 'Pending'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <h3>🔄 Recent Activity</h3>
              </div>
              {assignedPatients.length > 0 && (
                <div className={styles.activityItem}>
                  <span className={styles.activityIcon}>📋</span>
                  <div className={styles.activityContent}>
                    <div className={styles.activityTitle}>New Patients Assigned</div>
                    <div className={styles.activityDesc}>{assignedPatients.length} patient(s) waiting for time slot</div>
                  </div>
                </div>
              )}
              {confirmedAppointments.length > 0 && (
                <div className={styles.activityItem}>
                  <span className={styles.activityIcon}>✅</span>
                  <div className={styles.activityContent}>
                    <div className={styles.activityTitle}>Confirmed Appointments</div>
                    <div className={styles.activityDesc}>{confirmedAppointments.length} appointment(s) confirmed and paid</div>
                  </div>
                </div>
              )}
              {pendingFeedbacks.length > 0 && (
                <div className={styles.activityItem}>
                  <span className={styles.activityIcon}>⭐</span>
                  <div className={styles.activityContent}>
                    <div className={styles.activityTitle}>Pending Feedback</div>
                    <div className={styles.activityDesc}>{pendingFeedbacks.length} patient(s) yet to give feedback</div>
                  </div>
                </div>
              )}
              {availableRequests.length > 0 && (
                <div className={styles.activityItem}>
                  <span className={styles.activityIcon}>📍</span>
                  <div className={styles.activityContent}>
                    <div className={styles.activityTitle}>Available Requests</div>
                    <div className={styles.activityDesc}>{availableRequests.length} patient(s) need a doctor</div>
                  </div>
                </div>
              )}
              {assignedPatients.length === 0 && confirmedAppointments.length === 0 && pendingFeedbacks.length === 0 && availableRequests.length === 0 && (
                <div className={styles.emptyState}>No recent activity</div>
              )}
            </div>
          </>
        )}
        
        {/* Assigned Patients Tab */}
        {activeTab === 'assigned' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>👥 Assigned Patients - Need Time Slot ({assignedPatients.length})</h2>
            </div>
            {assignedPatients.length === 0 ? (
              <div className={styles.emptyState}>No assigned patients. Check Available Requests tab to accept new patients!</div>
            ) : (
              <div className={styles.patientsGrid}>
                {assignedPatients.map(patient => (
                  <div key={patient.id} className={styles.patientCard}>
                    <div className={styles.patientHeader}>
                      <div className={styles.patientAvatar}>
                        {patient.patientName?.charAt(0).toUpperCase()}
                      </div>
                      <div className={styles.patientInfo}>
                        <div className={styles.patientName}>{patient.patientName}</div>
                        <div className={styles.patientDisease}>🏥 {patient.disease}</div>
                      </div>
                    </div>
                    <div className={styles.patientDetails}>
                      <div className={styles.detailRow}>
                        <span>📞</span>
                        <span>{patient.patientPhone || 'Not provided'}</span>
                      </div>
                      <div className={styles.detailRow}>
                        <span>🎂</span>
                        <span>Age: {patient.patientAge || 'N/A'}</span>
                      </div>
                      <div className={styles.detailRow}>
                        <span>📍</span>
                        <span>{patient.patientAddress || 'Address not provided'}</span>
                      </div>
                      <div className={styles.detailRow}>
                        <span>📝</span>
                        <span>{patient.symptoms || 'No symptoms listed'}</span>
                      </div>
                    </div>
                    <button 
                      className={styles.proposeBtn}
                      onClick={() => {
                        setSelectedAppointment(patient);
                        setShowTimeSlotModal(true);
                      }}
                    >
                      📅 Propose Time Slot
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        
        {/* Confirmed Appointments Tab */}
        {activeTab === 'confirmed' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>✅ Confirmed Appointments - Ready for Visit ({(confirmedAppointments.length + ongoingAppointments.length)})</h2>
            </div>
            {confirmedAppointments.length === 0 && ongoingAppointments.length === 0 ? (
              <div className={styles.emptyState}>No confirmed appointments.</div>
            ) : (
              <div className={styles.appointmentsList}>
                {[...confirmedAppointments, ...ongoingAppointments].map(app => {
                  const status = getStatusBadge(app.status);
                  return (
                    <div key={app.id} className={styles.appointmentCard}>
                      <div className={styles.appointmentHeader}>
                        <div className={styles.patientInfo}>
                          <div className={styles.patientName}>{app.patientName}</div>
                          <div className={styles.appointmentTime}>
                            📅 {app.proposedSlot ? new Date(app.proposedSlot).toLocaleString() : 'Date TBD'}
                          </div>
                        </div>
                        <span className={styles.statusChip} style={{ background: status.bg, color: status.color }}>
                          {status.icon} {status.text}
                        </span>
                      </div>
                      <div className={styles.appointmentDetails}>
                        <div className={styles.detailRow}>
                          <span>🏥</span>
                          <span><strong>Disease:</strong> {app.disease}</span>
                        </div>
                        <div className={styles.detailRow}>
                          <span>📍</span>
                          <span><strong>Address:</strong> {app.patientAddress}</span>
                        </div>
                        <div className={styles.detailRow}>
                          <span>📞</span>
                          <span><strong>Phone:</strong> {app.patientPhone}</span>
                        </div>
                        <div className={styles.detailRow}>
                          <span>💰</span>
                          <span><strong>Amount:</strong> ₹{app.amount}</span>
                        </div>
                      </div>
                      <div className={styles.appointmentActions}>
                        {app.status === 'CONFIRMED' && (
                          <button className={styles.startVisitBtn} onClick={() => startVisit(app)}>
                            🚗 Start Visit & Share Location
                          </button>
                        )}
                        {app.status === 'ONGOING' && (
                          <>
                            <button className={styles.trackBtn} onClick={() => {
                              setTrackingAppointment(app);
                              setShowLiveTracking(true);
                              startLocationTracking(app.id, app.patientId);
                            }}>
                              📍 Live Tracking
                            </button>
                            <button className={styles.completeVisitBtn} onClick={() => completeVisit(app)}>
                              ✅ Complete Visit
                            </button>
                          </>
                        )}
                        <button className={styles.cancelAppointmentBtn} onClick={() => {
                          setSelectedAppointment(app);
                          setShowCancelModal(true);
                        }}>
                          ❌ Cancel
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        
        {/* Schedule Tab */}
        {activeTab === 'schedule' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>📅 Today's Complete Schedule</h2>
              <div className={styles.dateDisplay}>{new Date().toLocaleDateString()}</div>
            </div>
            {todaySchedule.length === 0 ? (
              <div className={styles.emptyState}>No appointments scheduled for today</div>
            ) : (
              <div className={styles.scheduleList}>
                {todaySchedule.map(app => (
                  <div key={app.id} className={styles.scheduleCard}>
                    <div className={styles.scheduleTimeLarge}>
                      <div className={styles.timeMain}>
                        {app.proposedSlot ? new Date(app.proposedSlot).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'TBD'}
                      </div>
                      <div className={styles.timeDate}>
                        {app.proposedSlot ? new Date(app.proposedSlot).toLocaleDateString() : ''}
                      </div>
                    </div>
                    <div className={styles.scheduleContent}>
                      <div className={styles.patientNameLarge}>{app.patientName}</div>
                      <div className={styles.patientCondition}>{app.disease}</div>
                      <div className={styles.patientAddress}>{app.patientAddress}</div>
                    </div>
                    <div className={styles.scheduleActions}>
                      <span className={styles.statusChip} style={{ background: '#dbeafe', color: '#3b82f6' }}>
                        {app.status === 'CONFIRMED' ? 'Confirmed' : app.status === 'ONGOING' ? 'Ongoing' : 'Pending'}
                      </span>
                      {app.status === 'CONFIRMED' && (
                        <button className={styles.startBtnSmall} onClick={() => startVisit(app)}>Start</button>
                      )}
                      {app.status === 'ONGOING' && (
                        <button className={styles.completeBtnSmall} onClick={() => completeVisit(app)}>Complete</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        
        {/* History Tab */}
        {activeTab === 'history' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>📋 Visit History & Feedback</h2>
            </div>
            {[...pendingFeedbacks, ...completedVisits].length === 0 ? (
              <div className={styles.emptyState}>No completed visits yet.</div>
            ) : (
              <div className={styles.historyList}>
                {[...pendingFeedbacks, ...completedVisits].map(visit => (
                  <div key={visit.id} className={styles.historyCard}>
                    <div className={styles.historyHeader}>
                      <div className={styles.patientInfo}>
                        <div className={styles.patientName}>{visit.patientName}</div>
                        <div className={styles.visitDate}>📅 {new Date(visit.updatedAt).toLocaleDateString()}</div>
                      </div>
                      <div className={styles.visitEarnings}>💰 ₹{visit.amount}</div>
                    </div>
                    <div className={styles.historyDetails}>
                      <div className={styles.detailRow}>
                        <span>🏥</span>
                        <span><strong>Disease:</strong> {visit.disease}</span>
                      </div>
                      {visit.prescription && visit.prescription.medicines && (
                        <div className={styles.prescriptionSummary}>
                          <strong>💊 Prescription:</strong>
                          <ul>
                            {visit.prescription.medicines.slice(0, 2).map((med, idx) => (
                              <li key={idx}>{med.name} - {med.dosage}</li>
                            ))}
                            {visit.prescription.medicines.length > 2 && <li>+{visit.prescription.medicines.length - 2} more</li>}
                          </ul>
                        </div>
                      )}
                    </div>
                    {visit.feedback && (
                      <div className={styles.feedbackBox}>
                        <div className={styles.feedbackHeader}>
                          <strong>⭐ Patient Feedback</strong>
                          <div className={styles.feedbackRating}>{'⭐'.repeat(visit.rating || 5)} ({visit.rating || 5}/5)</div>
                        </div>
                        <p className={styles.feedbackText}>"{visit.feedback}"</p>
                      </div>
                    )}
                    {visit.status === 'COMPLETED' && !visit.feedback && (
                      <div className={styles.waitingFeedback}>⏳ Waiting for patient feedback...</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        
        {/* Earnings Tab */}
        {activeTab === 'earnings' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>💰 Earnings Overview</h2>
            </div>
            <div className={styles.earningsOverview}>
              <div className={styles.earningsCard}>
                <div className={styles.earningsIcon}>📅</div>
                <div className={styles.earningsDetails}>
                  <div className={styles.earningsLabel}>Today</div>
                  <div className={styles.earningsAmount}>₹{todayEarnings.toLocaleString()}</div>
                </div>
              </div>
              <div className={styles.earningsCard}>
                <div className={styles.earningsIcon}>📊</div>
                <div className={styles.earningsDetails}>
                  <div className={styles.earningsLabel}>This Week</div>
                  <div className={styles.earningsAmount}>₹{weeklyEarnings.toLocaleString()}</div>
                </div>
              </div>
              <div className={styles.earningsCard}>
                <div className={styles.earningsIcon}>📈</div>
                <div className={styles.earningsDetails}>
                  <div className={styles.earningsLabel}>This Month</div>
                  <div className={styles.earningsAmount}>₹{monthlyEarnings.toLocaleString()}</div>
                </div>
              </div>
              <div className={styles.earningsCard}>
                <div className={styles.earningsIcon}>💰</div>
                <div className={styles.earningsDetails}>
                  <div className={styles.earningsLabel}>Total Earnings</div>
                  <div className={styles.earningsAmount}>₹{earnings.toLocaleString()}</div>
                </div>
              </div>
            </div>
            
            <div className={styles.analyticsSection}>
              <h3>📊 Performance Analytics</h3>
              <div className={styles.analyticsGrid}>
                <div className={styles.analyticsCard}>
                  <div className={styles.analyticsValue}>{analytics.totalVisits}</div>
                  <div className={styles.analyticsLabel}>Total Visits</div>
                </div>
                <div className={styles.analyticsCard}>
                  <div className={styles.analyticsValue}>{analytics.thisMonthVisits}</div>
                  <div className={styles.analyticsLabel}>This Month</div>
                </div>
                <div className={styles.analyticsCard}>
                  <div className={styles.analyticsValue}>{analytics.completionRate}%</div>
                  <div className={styles.analyticsLabel}>Completion Rate</div>
                </div>
                <div className={styles.analyticsCard}>
                  <div className={styles.analyticsValue}>{analytics.avgRating}</div>
                  <div className={styles.analyticsLabel}>Average Rating</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      
      {/* Time Slot Proposal Modal */}
      {showTimeSlotModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowTimeSlotModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>📅 Propose Time Slot</h3>
              <button className={styles.closeModal} onClick={() => setShowTimeSlotModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.patientInfoModal}>
                <div className={styles.patientAvatarLarge}>{selectedAppointment.patientName?.charAt(0)}</div>
                <div className={styles.patientDetailsModal}>
                  <div className={styles.patientNameModal}>{selectedAppointment.patientName}</div>
                  <div className={styles.patientConditionModal}>{selectedAppointment.disease}</div>
                  <div className={styles.patientAddressModal}>{selectedAppointment.patientAddress}</div>
                </div>
              </div>
              <div className={styles.formGroup}>
                <label>Select Date & Time</label>
                <input 
                  type="datetime-local" 
                  value={proposedDateTime} 
                  onChange={e => setProposedDateTime(e.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                  className={styles.datetimeInput}
                  required
                />
              </div>
              <div className={styles.infoBox}>
                <span className={styles.infoIcon}>💡</span>
                <span>Propose a convenient time slot. Patient will be notified and can accept or decline.</span>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowTimeSlotModal(false)}>Cancel</button>
              <button className={styles.proposeBtn} onClick={proposeTimeSlot}>Propose Slot</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Prescription Modal */}
      {showPrescriptionModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowPrescriptionModal(false)}>
          <div className={styles.modalLarge} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>💊 Write Prescription</h3>
              <button className={styles.closeModal} onClick={() => setShowPrescriptionModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.prescriptionForm}>
                <div className={styles.formGroup}>
                  <label>Diagnosis *</label>
                  <input 
                    type="text" 
                    value={prescriptionData.diagnosis} 
                    onChange={e => setPrescriptionData({...prescriptionData, diagnosis: e.target.value})}
                    placeholder="e.g., Acute Viral Fever, Hypertension, Diabetes"
                    required
                  />
                </div>
                
                <h4>Medicines Prescribed</h4>
                {prescriptionData.medicines.map((med, index) => (
                  <div key={index} className={styles.medicineRow}>
                    <input 
                      type="text" 
                      placeholder="Medicine Name" 
                      value={med.name} 
                      onChange={e => updateMedicine(index, 'name', e.target.value)} 
                      className={styles.medicineName}
                    />
                    <input 
                      type="text" 
                      placeholder="Dosage (e.g., 500mg)" 
                      value={med.dosage} 
                      onChange={e => updateMedicine(index, 'dosage', e.target.value)} 
                      className={styles.medicineDosage}
                    />
                    <input 
                      type="text" 
                      placeholder="Duration (e.g., 5 days)" 
                      value={med.duration} 
                      onChange={e => updateMedicine(index, 'duration', e.target.value)} 
                      className={styles.medicineDuration}
                    />
                    <select 
                      value={med.timing} 
                      onChange={e => updateMedicine(index, 'timing', e.target.value)} 
                      className={styles.medicineTiming}
                    >
                      <option value="">Timing</option>
                      <option value="Before Meal">Before Meal</option>
                      <option value="After Meal">After Meal</option>
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                      <option value="Night">Night</option>
                    </select>
                    <button type="button" className={styles.removeMedicineBtn} onClick={() => removeMedicine(index)}>✕</button>
                  </div>
                ))}
                <button type="button" className={styles.addMedicineBtn} onClick={addMedicine}>+ Add Medicine</button>
                
                <div className={styles.formGroup}>
                  <label>Additional Advice</label>
                  <textarea 
                    rows="2" 
                    value={prescriptionData.advice} 
                    onChange={e => setPrescriptionData({...prescriptionData, advice: e.target.value})}
                    placeholder="e.g., Rest, Drink plenty of water, Avoid spicy food"
                  />
                </div>
                
                <div className={styles.formGroup}>
                  <label>Follow-up Date</label>
                  <input 
                    type="date" 
                    value={prescriptionData.followUpDate} 
                    onChange={e => setPrescriptionData({...prescriptionData, followUpDate: e.target.value})}
                    min={new Date().toISOString().split('T')[0]}
                  />
                </div>
                
                <div className={styles.formGroup}>
                  <label>Additional Notes</label>
                  <textarea 
                    rows="2" 
                    value={prescriptionData.notes} 
                    onChange={e => setPrescriptionData({...prescriptionData, notes: e.target.value})}
                    placeholder="Any additional instructions for the patient"
                  />
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowPrescriptionModal(false)}>Cancel</button>
              <button className={styles.submitPrescriptionBtn} onClick={submitPrescriptionAndComplete}>Complete Visit</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Cancel Modal */}
      {showCancelModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowCancelModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>❌ Cancel Appointment</h3>
              <button className={styles.closeModal} onClick={() => setShowCancelModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <p>Are you sure you want to cancel the appointment with <strong>{selectedAppointment.patientName}</strong>?</p>
              <div className={styles.formGroup}>
                <label>Reason for cancellation</label>
                <textarea 
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows="3"
                  placeholder="Please provide a reason for cancellation..."
                  required
                />
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowCancelModal(false)}>Go Back</button>
              <button className={styles.confirmCancelBtn} onClick={cancelAppointment}>Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Live Tracking Modal with Google Maps Animated Car */}
      {showLiveTracking && trackingAppointment && (
        <div className={styles.modalOverlay}>
          <div className={styles.liveTrackingModal}>
            <div className={styles.modalHeader}>
              <h3>🚗 Live Location Tracking - Animated Car on Google Maps</h3>
              <button className={styles.closeModal} onClick={stopLocationTracking}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.trackingPatientInfo}>
                <div className={styles.patientAvatarLarge}>{trackingAppointment.patientName?.charAt(0)}</div>
                <div className={styles.trackingDetails}>
                  <div className={styles.patientName}>{trackingAppointment.patientName}</div>
                  <div className={styles.patientAddress}>{trackingAppointment.patientAddress}</div>
                  <div className={styles.trackingStatus}>
                    <span className={styles.liveDot}></span>
                    Live Google Maps Tracking - Car Moving in Real Time
                  </div>
                </div>
              </div>
              
              {/* Google Maps Container */}
              <div className={styles.mapContainer}>
                <div ref={mapContainerRef} style={{ width: '100%', height: '400px', borderRadius: '12px' }}></div>
              </div>
              
              {distance && duration && (
                <div className={styles.distanceInfo}>
                  <div className={styles.distanceCard}>
                    <span className={styles.distanceIcon}>📍</span>
                    <div>
                      <div className={styles.distanceLabel}>Distance to Patient</div>
                      <div className={styles.distanceValue}>{distance} km</div>
                    </div>
                  </div>
                  <div className={styles.distanceCard}>
                    <span className={styles.distanceIcon}>⏱️</span>
                    <div>
                      <div className={styles.distanceLabel}>Estimated Arrival</div>
                      <div className={styles.distanceValue}>{duration} minutes</div>
                    </div>
                  </div>
                  {arrivalTime && (
                    <div className={styles.distanceCard}>
                      <span className={styles.distanceIcon}>🕐</span>
                      <div>
                        <div className={styles.distanceLabel}>ETA</div>
                        <div className={styles.distanceValue}>{arrivalTime}</div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              <div className={styles.progressContainer}>
                <div className={styles.progressLabel}>Journey Progress</div>
                <div className={styles.progressBarTrack}>
                  <div 
                    className={styles.progressBarFill} 
                    style={{ width: `${Math.max(0, Math.min(100, 100 - (distance / 20) * 100))}%` }}
                  >
                    <div className={styles.progressCar}>🚗</div>
                  </div>
                </div>
                <div className={styles.progressStatus}>
                  {distance && distance > 0.5 
                    ? `🚗 ${Math.ceil(distance * 5)} minutes remaining` 
                    : distance && distance <= 0.5 
                      ? '📍 Almost there! Arriving soon' 
                      : '🔄 Loading map and calculating route...'}
                </div>
              </div>
              
              <div className={styles.trackingTips}>
                <span className={styles.tipsIcon}>💡</span>
                <div>
                  <strong>Live Google Maps Tracking:</strong> Your car icon moves in real-time on the map. The blue line shows your route to the patient's location. Patient can see your exact location.
                </div>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.stopTrackingBtn} onClick={stopLocationTracking}>🛑 Stop Sharing</button>
              <button className={styles.completeVisitBtn} onClick={() => completeVisit(trackingAppointment)}>✅ Complete Visit</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Earnings Modal */}
      {showEarningsModal && (
        <div className={styles.modalOverlay} onClick={() => setShowEarningsModal(false)}>
          <div className={styles.modalSmall} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>💰 Earnings Breakdown</h3>
              <button className={styles.closeModal} onClick={() => setShowEarningsModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.earningsBreakdown}>
                <div className={styles.breakdownItem}>
                  <span>Today</span>
                  <strong>₹{todayEarnings.toLocaleString()}</strong>
                </div>
                <div className={styles.breakdownItem}>
                  <span>This Week</span>
                  <strong>₹{weeklyEarnings.toLocaleString()}</strong>
                </div>
                <div className={styles.breakdownItem}>
                  <span>This Month</span>
                  <strong>₹{monthlyEarnings.toLocaleString()}</strong>
                </div>
                <div className={styles.breakdownItem}>
                  <span>Total</span>
                  <strong>₹{earnings.toLocaleString()}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DoctorDashboard;