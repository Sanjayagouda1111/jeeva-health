import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import styles from './PatientDashboard.module.css';
import FreeMap from "../../components/FreeMap";

const PatientDashboard = () => {
  const navigate = useNavigate();
  const { user, logout, loading: authLoading } = useAuth();
  
  // UI States
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showNotifications, setShowNotifications] = useState(false);
  const [loading, setLoading] = useState(true);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  
  // Modal States
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [showLiveTracking, setShowLiveTracking] = useState(false);
  
  // Data States
  const [appointments, setAppointments] = useState([]);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [proposedSlotData, setProposedSlotData] = useState(null);
  
  // Form States
  const [feedbackText, setFeedbackText] = useState('');
  const [rating, setRating] = useState(5);
  const [cancelReason, setCancelReason] = useState('');
  
  // Tracking States
  const [trackingAppointment, setTrackingAppointment] = useState(null);
  const [doctorCurrentLocation, setDoctorCurrentLocation] = useState(null);
  const [patientLocation, setPatientLocation] = useState(null);
  const [distance, setDistance] = useState(null);
  const [duration, setDuration] = useState(null);
  const [animationProgress, setAnimationProgress] = useState(0);
  const [arrivalTime, setArrivalTime] = useState(null);
  
  // Refs
  const trackingIntervalRef = useRef(null);
  const socketRef = useRef(null);
  const refreshIntervalRef = useRef(null);
  const animationFrameRef = useRef(null);
  
  // Stats
  const [stats, setStats] = useState({
    total: 0, completed: 0, upcoming: 0, cancelled: 0, totalSpent: 0
  });

  // Helper: Clean doctor name
  const getCleanDoctorName = useCallback((name) => {
    if (!name) return 'Waiting for assignment';
    return name.replace(/^Dr\.\s*/i, '');
  }, []);

  // Helper: Calculate distance between two points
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

  // Interpolate position for smooth car animation
  const interpolatePosition = (start, end, progress) => {
    if (!start || !end) return start;
    return {
      lat: start.lat + (end.lat - start.lat) * progress,
      lng: start.lng + (end.lng - start.lng) * progress
    };
  };

  // Animate car movement on patient side
  const animateCarMovement = useCallback((startLoc, endLoc, durationMs = 3000) => {
    const startTime = Date.now();
    
    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      
      setAnimationProgress(progress);
      
      const animatedPos = interpolatePosition(startLoc, endLoc, progress);
      setDoctorCurrentLocation(animatedPos);
      
      const newDistance = calculateDistance(animatedPos.lat, animatedPos.lng, endLoc.lat, endLoc.lng);
      if (newDistance !== null) {
        setDistance(newDistance.toFixed(1));
        const minutesLeft = Math.ceil(newDistance * 5);
        setDuration(minutesLeft);
        
        const arrival = new Date();
        arrival.setMinutes(arrival.getMinutes() + minutesLeft);
        setArrivalTime(arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
      
      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        setAnimationProgress(1);
        animationFrameRef.current = null;
      }
    };
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    animationFrameRef.current = requestAnimationFrame(animate);
  }, [calculateDistance]);

  // Fetch Appointments
  const fetchAppointments = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || !user?.id) return;

      const response = await fetch(`http://localhost:5000/api/appointments?patientId=${user.id}`, {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });

      const data = await response.json();
      const appointmentsList = Array.isArray(data.data) ? data.data : [];

      console.log('📋 Appointments loaded:', appointmentsList.length);
      
      setAppointments(appointmentsList);
      localStorage.setItem('cachedAppointments', JSON.stringify(appointmentsList));
      
      const completed = appointmentsList.filter(a => a.status === 'COMPLETED').length;
      const upcoming = appointmentsList.filter(a => ['CONFIRMED', 'ONGOING', 'ASSIGNED'].includes(a.status)).length;
      const pendingPayment = appointmentsList.filter(a => a.status === 'AWAITING_PAYMENT' || a.status === 'SLOT_PROPOSED').length;
      const cancelled = appointmentsList.filter(a => a.status === 'CANCELLED').length;
      const totalSpent = appointmentsList
        .filter(a => a.paymentDone)
        .reduce((sum, a) => sum + (parseFloat(a.amount) || 500), 0);
      
      setStats({ 
        total: appointmentsList.length, 
        completed, 
        upcoming: upcoming + pendingPayment, 
        cancelled, 
        totalSpent 
      });
      
    } catch (error) {
      console.error('Error fetching appointments:', error);
    }
  }, [user?.id]);

  // Load cached data on mount
  useEffect(() => {
    const cachedAppointments = localStorage.getItem('cachedAppointments');
    if (cachedAppointments) {
      try {
        const parsed = JSON.parse(cachedAppointments);
        setAppointments(parsed);
      } catch (e) {
        console.error('Error parsing cached appointments:', e);
      }
    }
  }, []);

  // Redirect non-patient users
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/');
      return;
    }

    if (user.role !== 'patient') {
      if (user.role === 'admin') {
        navigate('/admin-dashboard');
      } else if (user.role === 'doctor') {
        navigate('/doctor-dashboard');
      } else {
        navigate('/');
      }
    }
  }, [authLoading, user, navigate]);

  // Main data loading
  useEffect(() => {
    if (authLoading) return;

    const loadData = async () => {
      setLoading(true);
      await fetchAppointments();
      setLoading(false);
    };

    loadData();

    refreshIntervalRef.current = setInterval(() => {
      if (localStorage.getItem('token') && user?.id) fetchAppointments();
    }, 30000);

    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (trackingIntervalRef.current) clearInterval(trackingIntervalRef.current);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (socketRef.current) socketRef.current.close();
    };
  }, [authLoading, fetchAppointments, user?.id]);

  // Get user location with fallback
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const location = { lat: position.coords.latitude, lng: position.coords.longitude };
        setPatientLocation(location);
        
        const token = localStorage.getItem('token');
        if (token) {
          try {
            await fetch('http://localhost:5000/api/patients/location', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
              body: JSON.stringify({ latitude: location.lat, longitude: location.lng })
            });
          } catch (error) {
            console.error('Error sending location:', error);
          }
        }
      }, (error) => {
        console.error('Geolocation error:', error);
        setPatientLocation({ lat: 12.9716, lng: 77.5946 });
      }, {
        enableHighAccuracy: true
      });
    } else {
      setPatientLocation({ lat: 12.9716, lng: 77.5946 });
    }
  }, []);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !user?.id) return;
    
    const ws = new WebSocket('ws://localhost:5000');
    socketRef.current = ws;
    
    ws.onopen = () => {
      console.log('🔌 Patient WebSocket connected');
      ws.send(JSON.stringify({ type: 'register', userId: user.id.toString() }));
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📨 WebSocket message:', data.type);
      
      switch(data.type) {
        case 'SLOT_PROPOSED':
          addNotification(`📅 Dr. ${data.doctorName} proposed a time slot`, 'info');
          fetchAppointments();
          break;
          
        case 'DOCTOR_LOCATION_UPDATE':
          const newDoctorLoc = { lat: data.latitude, lng: data.longitude };
          if (patientLocation) {
            const dist = calculateDistance(data.latitude, data.longitude, patientLocation.lat, patientLocation.lng);
            setDistance(dist.toFixed(1));
            const minutesLeft = Math.ceil(dist * 5);
            setDuration(minutesLeft);
            
            const arrival = new Date();
            arrival.setMinutes(arrival.getMinutes() + minutesLeft);
            setArrivalTime(arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            
            if (doctorCurrentLocation) {
              animateCarMovement(doctorCurrentLocation, newDoctorLoc, 1000);
            } else {
              setDoctorCurrentLocation(newDoctorLoc);
            }
          } else {
            setDoctorCurrentLocation(newDoctorLoc);
          }
          break;
          
        case 'DOCTOR_ON_WAY':
          addNotification(`🚗 Dr. ${data.doctorName} is on the way to your location!`, 'success');
          fetchAppointments();
          break;
          
        case 'VISIT_COMPLETED':
          addNotification(`🏥 Visit completed by Dr. ${data.doctorName}. Please share your feedback!`, 'success');
          fetchAppointments();
          stopTracking();
          break;
          
        case 'PAYMENT_CONFIRMED':
          addNotification(`✅ Payment confirmed! Your appointment is confirmed.`, 'success');
          fetchAppointments();
          break;
          
        default:
          console.log('Unknown message type:', data.type);
      }
    };
    
    ws.onerror = (error) => console.error('WebSocket error:', error);
    
    return () => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.close();
      }
    };
  }, [user?.id, patientLocation, doctorCurrentLocation, calculateDistance, animateCarMovement, fetchAppointments]);

  const addNotification = (message, type) => {
    const newNotification = {
      id: Date.now(),
      message,
      type,
      read: false,
      timestamp: new Date().toISOString()
    };
    setNotifications(prev => [newNotification, ...prev.slice(0, 49)]);
    setUnreadCount(prev => prev + 1);
    
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== newNotification.id));
    }, 5000);
  };

  // ACCEPT SLOT AND PROCESS PAYMENT
  const acceptSlotAndPay = async () => {
    if (paymentProcessing || !selectedAppointment) return;

    setPaymentProcessing(true);
    try {
      const token = localStorage.getItem('token');
      
      const acceptResponse = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/accept-slot`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
      });
      
      const acceptData = await acceptResponse.json();
      
      if (!acceptData.success) {
        throw new Error(acceptData.message || 'Failed to accept slot');
      }
      
      const paymentResponse = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/process-payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          amount: selectedAppointment.amount,
          paymentMethod: 'card'
        })
      });
      
      const paymentData = await paymentResponse.json();
      
      if (paymentData.success) {
        setShowPaymentModal(false);
        setShowSlotModal(false);
        await fetchAppointments();
        alert('✅ Payment successful! Appointment confirmed.');
        addNotification('Payment successful! Doctor will visit your location', 'success');
      } else {
        throw new Error(paymentData.message || 'Payment failed');
      }
    } catch (error) {
      console.error('Payment error:', error);
      alert('Payment failed: ' + error.message);
    } finally {
      setPaymentProcessing(false);
    }
  };

  // Cancel appointment
  const cancelAppointment = async () => {
    if (!cancelReason) {
      alert('Please provide a reason for cancellation');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ reason: cancelReason, cancelledBy: 'patient' })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowCancelModal(false);
        setCancelReason('');
        await fetchAppointments();
        alert('❌ Appointment cancelled successfully');
        addNotification('Appointment cancelled', 'warning');
      } else {
        alert('Cancellation failed: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Cancellation error:', error);
      alert('Error cancelling appointment');
    }
  };

  // Submit feedback
  const submitFeedback = async () => {
    if (!feedbackText) {
      alert('Please provide feedback');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${selectedAppointment.id}/feedback`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ feedback: feedbackText, rating })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setShowFeedbackModal(false);
        setFeedbackText('');
        setRating(5);
        await fetchAppointments();
        alert('⭐ Thank you for your feedback!');
        addNotification('Thank you for your feedback!', 'success');
      } else {
        alert('Failed to submit feedback');
      }
    } catch (error) {
      console.error('Feedback error:', error);
      alert('Error submitting feedback');
    }
  };

  // View proposed slot
  const viewProposedSlot = (appointment) => {
    setSelectedAppointment(appointment);
    setProposedSlotData({
      date: appointment.proposedSlot,
      doctorName: getCleanDoctorName(appointment.doctor?.name),
      amount: appointment.amount || 500,
      doctorNotes: appointment.doctorNotes || 'No additional notes'
    });
    setShowSlotModal(true);
  };

  // Start live tracking
  const startTracking = useCallback((appointment) => {
    setTrackingAppointment(appointment);
    setShowLiveTracking(true);
    setAnimationProgress(0);
    
    const fetchDoctorLocation = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`http://localhost:5000/api/doctors/location/${appointment.doctorId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();
        
        if (data.location?.latitude) {
          const doctorLoc = { lat: data.location.latitude, lng: data.location.longitude };
          setDoctorCurrentLocation(doctorLoc);
          
          if (patientLocation) {
            const dist = calculateDistance(doctorLoc.lat, doctorLoc.lng, patientLocation.lat, patientLocation.lng);
            setDistance(dist.toFixed(1));
            const minutesLeft = Math.ceil(dist * 5);
            setDuration(minutesLeft);
            
            const arrival = new Date();
            arrival.setMinutes(arrival.getMinutes() + minutesLeft);
            setArrivalTime(arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            
            animateCarMovement(doctorLoc, patientLocation, dist * 60000);
          }
        }
      } catch (error) {
        console.error('Error fetching doctor location:', error);
      }
    };
    
    fetchDoctorLocation();
    trackingIntervalRef.current = setInterval(fetchDoctorLocation, 3000);
  }, [patientLocation, calculateDistance, animateCarMovement]);

  const stopTracking = useCallback(() => {
    if (trackingIntervalRef.current) {
      clearInterval(trackingIntervalRef.current);
      trackingIntervalRef.current = null;
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    setShowLiveTracking(false);
    setTrackingAppointment(null);
    setDoctorCurrentLocation(null);
    setDistance(null);
    setDuration(null);
    setAnimationProgress(0);
    setArrivalTime(null);
  }, []);

  // Status badge helper
  const getStatusBadge = useCallback((status) => {
    const statusMap = {
      'PENDING': { text: 'Pending Admin Approval', icon: '⏳', color: '#f59e0b', bg: '#fef3c7', action: null },
      'ASSIGNED': { text: 'Doctor Assigned', icon: '👨‍⚕️', color: '#3b82f6', bg: '#dbeafe', action: 'waiting' },
      'SLOT_PROPOSED': { text: 'Slot Proposed', icon: '📅', color: '#8b5cf6', bg: '#ede9fe', action: 'view-slot' },
      'AWAITING_PAYMENT': { text: 'Payment Required', icon: '💰', color: '#f59e0b', bg: '#fef3c7', action: 'pay' },
      'CONFIRMED': { text: 'Confirmed', icon: '✅', color: '#10b981', bg: '#d1fae5', action: 'waiting' },
      'ONGOING': { text: 'Doctor on the Way', icon: '🚗', color: '#06b6d4', bg: '#cffafe', action: 'track' },
      'COMPLETED': { text: 'Visit Completed', icon: '🏥', color: '#059669', bg: '#d1fae5', action: 'feedback' },
      'CANCELLED': { text: 'Cancelled', icon: '❌', color: '#ef4444', bg: '#fee2e2', action: null }
    };
    return statusMap[status] || { text: status, icon: '📋', color: '#6b7280', bg: '#f3f4f6', action: null };
  }, []);

  // Request appointment - COMPLETE FIXED VERSION
  const requestAppointment = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const disease = formData.get('disease');
    
    if (!disease) {
      alert('Please describe your symptoms/disease');
      return;
    }
    
    const emergencyCheckbox = e.target.querySelector('input[name="emergency"]');
    const isEmergency = emergencyCheckbox ? emergencyCheckbox.checked : false;
    
    console.log('📝 Submitting appointment - Emergency:', isEmergency);
    console.log('📍 Patient Location:', patientLocation);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        alert('Please login again');
        return;
      }
      
      const appointmentData = {
        patientName: user?.name,
        patientAge: parseInt(formData.get('age')) || 23,
        patientPhone: user?.phone || formData.get('phone') || '7659870987',
        disease: disease,
        symptoms: formData.get('symptoms') || 'Skin burning sensation',
        patientAddress: formData.get('address') || 'rajarajeshwari nagar',
        preferredDate: formData.get('preferredDate') || new Date().toISOString().split('T')[0],
        preferredTime: formData.get('preferredTime') || '15:10',
        emergency: isEmergency,
        additionalNotes: formData.get('notes') || 'visit asap',
        patientLatitude: patientLocation?.lat || 12.9716,
        patientLongitude: patientLocation?.lng || 77.5946
      };
      
      console.log('📤 Sending appointment:', appointmentData);
      
      const response = await fetch('http://localhost:5000/api/appointments', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json', 
          'Authorization': `Bearer ${token}` 
        },
        body: JSON.stringify(appointmentData)
      });
      
      const data = await response.json();
      console.log('📥 Response:', data);
      
      if (data.success) {
        alert(isEmergency ? '🚨 EMERGENCY request sent! Admin will assign a doctor ASAP.' : '✅ Appointment request sent to admin!');
        await fetchAppointments();
        setActiveTab('appointments');
        e.target.reset();
        addNotification('Appointment request submitted successfully', 'success');
      } else {
        alert('Failed: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error:', error);
      alert('Error sending request: ' + error.message);
    }
  };

  // Mark notification as read
  const markNotificationAsRead = (notificationId) => {
    setNotifications(prev => 
      prev.map(notif => 
        notif.id === notificationId ? { ...notif, read: true } : notif
      )
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const completedAppointments = appointments.filter(a => a.status === 'COMPLETED');
  const prescriptionAppointments = appointments.filter(a => a.prescription);
  const billingAppointments = appointments.filter(a => a.amount != null);
  const progressPercent = distance && doctorCurrentLocation && patientLocation
    ? Math.max(0, Math.min(100, 100 - (distance / 20) * 100))
    : 0;

  if (loading) {
    return <div className={styles.loadingScreen}>Loading your dashboard...</div>;
  }

  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🏥</span>
          <span className={styles.logoText}>Jeeva Health</span>
        </div>
        
        <nav className={styles.nav}>
          {['dashboard', 'appointments', 'request', 'records', 'prescriptions', 'billing'].map(tab => (
            <button
              key={tab}
              className={`${styles.navItem} ${activeTab === tab ? styles.active : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              <span className={styles.navIcon}>
                {tab === 'dashboard' && '📊'}
                {tab === 'appointments' && '📅'}
                {tab === 'request' && '📝'}
                {tab === 'records' && '📋'}
                {tab === 'prescriptions' && '💊'}
                {tab === 'billing' && '💰'}
              </span>
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
          <button className={styles.navItem} onClick={logout}>
            <span className={styles.navIcon}>🚪</span> Logout
          </button>
        </nav>
        
        <div className={styles.profileSummary}>
          <img src={`https://ui-avatars.com/api/?name=${user?.name}&background=3b82f6&color=fff`} alt="Profile" />
          <div>
            <div className={styles.profileName}>{user?.name}</div>
            <div className={styles.profileEmail}>{user?.email}</div>
          </div>
        </div>
      </aside>
      
      {/* Main Content */}
      <main className={styles.main}>
        <header className={styles.header}>
          <div className={styles.welcomeMsg}>
            <h1>Hello, {user?.name}! 👋</h1>
            <p>Track your health journey with us</p>
          </div>
          
          <div className={styles.notificationBell} onClick={() => setShowNotifications(!showNotifications)}>
            <span className={styles.bellIcon}>🔔</span>
            {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
            {showNotifications && (
              <div className={styles.notificationDropdown}>
                {notifications.length === 0 ? (
                  <div className={styles.noNotifications}>No notifications</div>
                ) : (
                  notifications.map(notif => (
                    <div 
                      key={notif.id} 
                      className={`${styles.notificationItem} ${!notif.read ? styles.unread : ''}`}
                      onClick={() => markNotificationAsRead(notif.id)}
                    >
                      <div className={styles.notificationMessage}>{notif.message}</div>
                      <div className={styles.notificationTime}>
                        {new Date(notif.timestamp).toLocaleTimeString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </header>
        
        {/* Stats Cards */}
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>📅</div>
            <div className={styles.statValue}>{stats.total}</div>
            <div className={styles.statLabel}>Total Appointments</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>✅</div>
            <div className={styles.statValue}>{stats.completed}</div>
            <div className={styles.statLabel}>Completed</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>⏳</div>
            <div className={styles.statValue}>{stats.upcoming}</div>
            <div className={styles.statLabel}>Active/Upcoming</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statIcon}>💰</div>
            <div className={styles.statValue}>₹{stats.totalSpent}</div>
            <div className={styles.statLabel}>Total Spent</div>
          </div>
        </div>
        
        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>Recent Appointments</h2>
              <button onClick={() => setActiveTab('appointments')}>View All →</button>
            </div>
            {appointments.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No appointments yet. Click "Request" to book your first appointment!</p>
              </div>
            ) : (
              appointments.slice(0, 3).map(app => {
                const status = getStatusBadge(app.status);
                return (
                  <div key={app.id} className={styles.appointmentCard}>
                    <div className={styles.appointmentHeader}>
                      <div>
                        <div className={styles.doctorName}>{getCleanDoctorName(app.doctor?.name)}</div>
                        <div className={styles.appointmentDate}>
                          Requested: {new Date(app.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className={styles.statusBadge} style={{ background: status.bg, color: status.color }}>
                        {status.icon} {status.text}
                      </span>
                    </div>
                    <div className={styles.appointmentDetails}>
                      <p><strong>Disease:</strong> {app.disease}</p>
                      {app.proposedSlot && (
                        <p><strong>Proposed Slot:</strong> {new Date(app.proposedSlot).toLocaleString()}</p>
                      )}
                    </div>
                    <div className={styles.actionButtons}>
                      {(app.status === 'SLOT_PROPOSED') && (
                        <button className={styles.viewSlotBtn} onClick={() => viewProposedSlot(app)}>
                          📅 View Proposed Slot
                        </button>
                      )}
                      {(app.status === 'AWAITING_PAYMENT') && (
                        <button className={styles.payBtn} onClick={() => { 
                          setSelectedAppointment(app); 
                          setShowPaymentModal(true); 
                        }}>
                          💳 Pay ₹{app.amount}
                        </button>
                      )}
                      {(app.status === 'ONGOING') && (
                        <button className={styles.trackBtn} onClick={() => startTracking(app)}>
                          📍 Track Doctor
                        </button>
                      )}
                      {(app.status === 'COMPLETED' && !app.feedback) && (
                        <button className={styles.feedbackBtn} onClick={() => { 
                          setSelectedAppointment(app); 
                          setShowFeedbackModal(true); 
                        }}>
                          ⭐ Give Feedback
                        </button>
                      )}
                      {!['COMPLETED', 'CANCELLED'].includes(app.status) && (
                        <button className={styles.cancelAppointmentBtn} onClick={() => { 
                          setSelectedAppointment(app); 
                          setShowCancelModal(true); 
                        }}>
                          ❌ Cancel
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
        
        {/* Appointments Tab */}
        {activeTab === 'appointments' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>All Appointments</h2>
            </div>
            {appointments.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No appointments found. Click "Request" to book an appointment.</p>
              </div>
            ) : (
              appointments.map(app => {
                const status = getStatusBadge(app.status);
                return (
                  <div key={app.id} className={styles.appointmentCard}>
                    <div className={styles.appointmentHeader}>
                      <div>
                        <div className={styles.doctorName}>{getCleanDoctorName(app.doctor?.name)}</div>
                        <div className={styles.appointmentDate}>
                          Requested: {new Date(app.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                      <span className={styles.statusBadge} style={{ background: status.bg, color: status.color }}>
                        {status.icon} {status.text}
                      </span>
                    </div>
                    <div className={styles.appointmentDetails}>
                      <p><strong>Disease:</strong> {app.disease}</p>
                      {app.symptoms && <p><strong>Symptoms:</strong> {app.symptoms}</p>}
                      {app.proposedSlot && (
                        <p><strong>Proposed Slot:</strong> {new Date(app.proposedSlot).toLocaleString()}</p>
                      )}
                      {app.cancelReason && <p><strong>Cancellation Reason:</strong> {app.cancelReason}</p>}
                    </div>
                    <div className={styles.actionButtons}>
                      {(app.status === 'SLOT_PROPOSED') && (
                        <button className={styles.viewSlotBtn} onClick={() => viewProposedSlot(app)}>
                          📅 View & Accept
                        </button>
                      )}
                      {(app.status === 'AWAITING_PAYMENT') && (
                        <button className={styles.payBtn} onClick={() => { 
                          setSelectedAppointment(app); 
                          setShowPaymentModal(true); 
                        }}>
                          💳 Pay ₹{app.amount}
                        </button>
                      )}
                      {(app.status === 'ONGOING') && (
                        <button className={styles.trackBtn} onClick={() => startTracking(app)}>
                          📍 Track Doctor
                        </button>
                      )}
                      {(app.status === 'COMPLETED' && !app.feedback) && (
                        <button className={styles.feedbackBtn} onClick={() => { 
                          setSelectedAppointment(app); 
                          setShowFeedbackModal(true); 
                        }}>
                          ⭐ Feedback
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Records Tab */}
        {activeTab === 'records' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>Medical Records</h2>
            </div>
            {completedAppointments.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No completed visits yet.</p>
              </div>
            ) : (
              completedAppointments.map(app => (
                <div key={app.id} className={styles.recordCard}>
                  <div className={styles.recordHeader}>
                    <div>
                      <div className={styles.doctorName}>Dr. {getCleanDoctorName(app.doctor?.name)}</div>
                      <div className={styles.appointmentDate}>Visit Date: {new Date(app.updatedAt || app.createdAt).toLocaleDateString()}</div>
                    </div>
                    <span className={styles.statusBadge} style={{ background: '#d1fae5', color: '#065f46' }}>
                      ✅ Completed
                    </span>
                  </div>
                  <div className={styles.appointmentDetails}>
                    <p><strong>Issue:</strong> {app.disease}</p>
                    {app.doctorNotes && <p><strong>Doctor Notes:</strong> {app.doctorNotes}</p>}
                    {app.prescription && (
                      <p><strong>Prescription:</strong> {typeof app.prescription === 'string' ? app.prescription : JSON.stringify(app.prescription)}</p>
                    )}
                    {app.feedback && <p><strong>Feedback:</strong> {app.feedback}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Prescriptions Tab */}
        {activeTab === 'prescriptions' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>Prescriptions</h2>
            </div>
            {prescriptionAppointments.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No prescriptions available yet.</p>
              </div>
            ) : (
              prescriptionAppointments.map(app => (
                <div key={app.id} className={styles.recordCard}>
                  <div className={styles.recordHeader}>
                    <div>
                      <div className={styles.doctorName}>Dr. {getCleanDoctorName(app.doctor?.name)}</div>
                      <div className={styles.appointmentDate}>Issued: {new Date(app.updatedAt || app.createdAt).toLocaleDateString()}</div>
                    </div>
                  </div>
                  <div className={styles.appointmentDetails}>
                    <p><strong>Prescription:</strong></p>
                    <p>{typeof app.prescription === 'string' ? app.prescription : JSON.stringify(app.prescription)}</p>
                    {app.doctorNotes && <p><strong>Doctor Notes:</strong> {app.doctorNotes}</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Billing Tab */}
        {activeTab === 'billing' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>Billing</h2>
            </div>
            {billingAppointments.length === 0 ? (
              <div className={styles.emptyState}>
                <p>No billing records available.</p>
              </div>
            ) : (
              billingAppointments.map(app => (
                <div key={app.id} className={styles.recordCard}>
                  <div className={styles.recordHeader}>
                    <div>
                      <div className={styles.doctorName}>Dr. {getCleanDoctorName(app.doctor?.name)}</div>
                      <div className={styles.appointmentDate}>Requested: {new Date(app.createdAt).toLocaleDateString()}</div>
                    </div>
                    <span className={styles.statusBadge} style={{ background: app.paymentDone ? '#d1fae5' : '#fef3c7', color: app.paymentDone ? '#065f46' : '#92400e' }}>
                      {app.paymentDone ? 'Paid' : 'Pending'}
                    </span>
                  </div>
                  <div className={styles.appointmentDetails}>
                    <p><strong>Consultation Fee:</strong> ₹{app.amount || 0}</p>
                    <p><strong>GST (18%):</strong> ₹{((app.amount || 0) * 0.18).toFixed(2)}</p>
                    <p><strong>Total:</strong> ₹{((app.amount || 0) * 1.18).toFixed(2)}</p>
                    <p><strong>Status:</strong> {app.status}</p>
                  </div>
                  {!app.paymentDone && app.status === 'AWAITING_PAYMENT' && (
                    <div className={styles.actionButtons}>
                      <button className={styles.payBtn} onClick={() => { setSelectedAppointment(app); setShowPaymentModal(true); }}>
                        💳 Pay Now
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Request Appointment Tab */}
        {activeTab === 'request' && (
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <h2>Request New Appointment</h2>
            </div>
            <form onSubmit={requestAppointment} className={styles.requestForm}>
              <div className={styles.formGroup}>
                <label>Disease/Health Issue *</label>
                <input type="text" name="disease" required placeholder="e.g., Fever, Cold, Back Pain" />
              </div>
              
              <div className={styles.formGroup}>
                <label>Symptoms</label>
                <textarea name="symptoms" rows="3" placeholder="Describe your symptoms in detail"></textarea>
              </div>
              
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>Age</label>
                  <input type="number" name="age" placeholder="Your age" />
                </div>
                <div className={styles.formGroup}>
                  <label>Phone Number</label>
                  <input type="tel" name="phone" placeholder="Contact number" />
                </div>
              </div>
              
              <div className={styles.formGroup}>
                <label>Address</label>
                <input type="text" name="address" placeholder="Your full address for home visit" />
              </div>
              
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>Preferred Date</label>
                  <input type="date" name="preferredDate" />
                </div>
                <div className={styles.formGroup}>
                  <label>Preferred Time</label>
                  <input type="time" name="preferredTime" />
                </div>
              </div>
              
              <div className={styles.formGroup}>
                <label>Additional Notes</label>
                <textarea name="notes" rows="2" placeholder="Any additional information for the doctor"></textarea>
              </div>
              
              <div className={styles.formGroup}>
                <label className={styles.checkboxLabel}>
                  <input type="checkbox" name="emergency" />
                  🚨 This is an emergency (SOS will be sent)
                </label>
              </div>
              
              <button type="submit" className={styles.submitRequestBtn}>
                Submit Appointment Request
              </button>
            </form>
          </div>
        )}
      </main>
      
      {/* Slot Proposal Modal */}
      {showSlotModal && proposedSlotData && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowSlotModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>📅 Doctor's Proposed Slot</h3>
              <button className={styles.closeModal} onClick={() => setShowSlotModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.slotDetails}>
                <p><strong>Doctor:</strong> Dr. {proposedSlotData.doctorName}</p>
                <p><strong>Proposed Date & Time:</strong> {new Date(proposedSlotData.date).toLocaleString()}</p>
                <p><strong>Consultation Fee:</strong> ₹{proposedSlotData.amount}</p>
                <p><strong>Doctor's Notes:</strong> {proposedSlotData.doctorNotes}</p>
              </div>
              <div className={styles.modalActions}>
                <button className={styles.acceptSlotBtn} onClick={() => {
                  setShowSlotModal(false);
                  setShowPaymentModal(true);
                }}>
                  Accept & Proceed to Payment
                </button>
                <button className={styles.declineSlotBtn} onClick={() => {
                  if (window.confirm('Are you sure you want to decline this slot?')) {
                    setShowSlotModal(false);
                    alert('Slot declined. Doctor will be notified.');
                  }
                }}>
                  Decline Slot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Payment Modal */}
      {showPaymentModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowPaymentModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>💰 Complete Payment</h3>
              <button className={styles.closeModal} onClick={() => setShowPaymentModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <p><strong>Doctor:</strong> Dr. {getCleanDoctorName(selectedAppointment.doctor?.name)}</p>
              <p><strong>Consultation Fee:</strong> ₹{selectedAppointment.amount}</p>
              <p><strong>GST (18%):</strong> ₹{(selectedAppointment.amount * 0.18).toFixed(2)}</p>
              <p><strong>Total Amount:</strong> ₹{(selectedAppointment.amount * 1.18).toFixed(2)}</p>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowPaymentModal(false)}>Cancel</button>
              <button className={styles.payNowBtn} onClick={acceptSlotAndPay} disabled={paymentProcessing}>
                {paymentProcessing ? 'Processing...' : `Pay ₹${(selectedAppointment.amount * 1.18).toFixed(2)}`}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Feedback Modal */}
      {showFeedbackModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowFeedbackModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>⭐ Share Your Experience</h3>
              <button className={styles.closeModal} onClick={() => setShowFeedbackModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.ratingSection}>
                <label>Rating</label>
                <div className={styles.stars}>
                  {[1,2,3,4,5].map(star => (
                    <span key={star} className={`${styles.star} ${star <= rating ? styles.active : ''}`} onClick={() => setRating(star)}>★</span>
                  ))}
                </div>
              </div>
              <div className={styles.feedbackSection}>
                <label>Your Feedback</label>
                <textarea value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} rows="4" placeholder="How was your experience with the doctor?"></textarea>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowFeedbackModal(false)}>Cancel</button>
              <button className={styles.submitBtn} onClick={submitFeedback}>Submit Feedback</button>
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
              <p>Are you sure you want to cancel this appointment?</p>
              <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows="3" placeholder="Please tell us why you're cancelling..."></textarea>
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.cancelBtn} onClick={() => setShowCancelModal(false)}>Go Back</button>
              <button className={styles.confirmCancelBtn} onClick={cancelAppointment}>Confirm Cancellation</button>
            </div>
          </div>
        </div>
      )}
      
      {/* Live Tracking Modal */}
      {showLiveTracking && trackingAppointment && (
        <div className={styles.modalOverlay}>
          <div className={styles.liveTrackingModal}>
            <div className={styles.modalHeader}>
              <h3>🚗 Live Doctor Tracking</h3>
              <button className={styles.closeModal} onClick={stopTracking}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.trackingInfo}>
                <div className={styles.doctorInfoCard}>
                  <div className={styles.doctorAvatar}>{trackingAppointment.doctor?.name?.charAt(0) || 'D'}</div>
                  <div className={styles.doctorDetails}>
                    <div className={styles.doctorNameLarge}>Dr. {getCleanDoctorName(trackingAppointment.doctor?.name)}</div>
                    <div className={styles.doctorSpecialty}>{trackingAppointment.doctor?.specialization || 'General Physician'}</div>
                    <div className={styles.trackingStatusBadge}>
                      <span className={styles.liveDot}></span> Live Location Active
                    </div>
                  </div>
                </div>
              </div>
              
              <div className={styles.mapContainer} style={{ height: '300px', width: '100%' }}>
                <FreeMap 
                  doctorLocation={doctorCurrentLocation}
                  patientLocation={patientLocation}
                  showRoute={true}
                  animationProgress={animationProgress}
                />
              </div>
              
              {distance && duration && (
                <div className={styles.distanceInfo}>
                  <div>📍 Distance: {distance} km</div>
                  <div>⏱️ ETA: {duration} minutes</div>
                  {arrivalTime && <div>🕐 Arrival: {arrivalTime}</div>}
                  <div className={styles.progressBar}>
                    <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              )}
            </div>
            <div className={styles.modalFooter}>
              <button className={styles.stopTrackingBtn} onClick={stopTracking}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientDashboard;