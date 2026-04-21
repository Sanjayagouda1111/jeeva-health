import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useRealtime } from '../../hooks/useRealtime';
import FreeMap from '../../components/FreeMap';
import styles from './AdminDashboard.module.css';

const AdminDashboard = () => {
  const { user, logout, loading: authLoading } = useAuth();
  const { isConnected: socketConnected, newBookingAlert } = useRealtime();
  
  // UI States
  // UI States
const [activeTab, setActiveTab] = useState('dashboard');
const [loading, setLoading] = useState(true);
const [currentTime, setCurrentTime] = useState(new Date());
const [showNotifications, setShowNotifications] = useState(false);
const [showAssignModal, setShowAssignModal] = useState(false);
const [showDoctorDetailsModal, setShowDoctorDetailsModal] = useState(false);
const [showPatientDetailsModal, setShowPatientDetailsModal] = useState(false);
const [showAnalyticsModal, setShowAnalyticsModal] = useState(false);
const [selectedPatient, setSelectedPatient] = useState(null);
const [selectedAppointment, setSelectedAppointment] = useState(null);
const [selectedDoctorId, setSelectedDoctorId] = useState('');
const [showAddDoctorModal, setShowAddDoctorModal] = useState(false);
const [selectedDoctor, setSelectedDoctor] = useState(null);
  // Data States
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activityLog, setActivityLog] = useState([]);
  const [emergencyCases, setEmergencyCases] = useState([]);
  const [feedbackReports, setFeedbackReports] = useState([]);
  const [nearbyDoctors, setNearbyDoctors] = useState([]);
  const [fetchingNearbyDoctors, setFetchingNearbyDoctors] = useState(false);
  const [liveStats, setLiveStats] = useState({
    onlineDoctors: 0,
    activeVisits: 0,
    waitingPatients: 0,
    todayVisits: 0
  });
  
  // Filter States
  const [dateFilter, setDateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Metrics State
  const [metrics, setMetrics] = useState({
    totalPatients: 0,
    totalDoctors: 0,
    activeDoctors: 0,
    totalAppointments: 0,
    pendingAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
    emergencyAppointments: 0,
    todayRevenue: 0,
    weeklyRevenue: 0,
    monthlyRevenue: 0,
    occupancyRate: 0,
    completionRate: 0,
    patientSatisfaction: 0,
    totalEarnings: 0,
    growthRate: 0
  });

  // Revenue Data
  const [revenueData, setRevenueData] = useState({
    daily: [],
    monthly: []
  });

  // Performance Metrics
  const [doctorPerformance, setDoctorPerformance] = useState([]);
  
  const [newDoctorData, setNewDoctorData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    specialization: '',
    latitude: '',
    longitude: '',
    isAvailable: true
  });

  // Socket ref
  const socketRef = useRef(null);

  // Real-time clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Update live stats
  useEffect(() => {
    const interval = setInterval(() => {
      setLiveStats({
        onlineDoctors: doctors.filter(d => d.isAvailable).length,
        activeVisits: appointments.filter(a => a.status === 'ONGOING').length,
        waitingPatients: appointments.filter(a => a.status === 'PENDING').length,
        todayVisits: appointments.filter(a => 
          new Date(a.createdAt).toDateString() === new Date().toDateString()
        ).length
      });
    }, 5000);
    return () => clearInterval(interval);
  }, [doctors, appointments]);

  // Add notification helper
  const addNotification = useCallback((title, message, icon) => {
    const newNotification = {
      id: Date.now(),
      title,
      message,
      icon,
      time: 'Just now',
      read: false,
      timestamp: new Date().toISOString()
    };
    setNotifications(prev => [newNotification, ...prev.slice(0, 49)]);
  }, []);

  // Add activity log helper
  const addActivityLog = useCallback((action, details, type) => {
    const newActivity = {
      id: Date.now(),
      action,
      details,
      type,
      timestamp: new Date().toISOString(),
      admin: user?.name || 'Admin'
    };
    setActivityLog(prev => [newActivity, ...prev.slice(0, 99)]);
  }, [user?.name]);

  const calculateDistance = useCallback((lat1, lng1, lat2, lng2) => {
    if (!lat1 || !lng1 || !lat2 || !lng2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }, []);

  const getDoctorMatchScore = useCallback((appointment, doctor) => {
    if (!appointment || !doctor || !doctor.specialization) return 0;
    const lowerSpecialty = doctor.specialization.toLowerCase();
    const combinedText = `${appointment.disease || ''} ${appointment.symptoms || ''}`.toLowerCase();
    if (combinedText.includes(lowerSpecialty)) return 100;
    if (lowerSpecialty.includes('general')) return 50;
    if (lowerSpecialty.includes('skin') && combinedText.includes('skin')) return 90;
    if (lowerSpecialty.includes('cardio') && combinedText.includes('heart')) return 90;
    if (lowerSpecialty.includes('pediatric') && combinedText.includes('child')) return 90;
    if (lowerSpecialty.includes('orthopedic') && combinedText.includes('bone')) return 90;
    return 10;
  }, []);

  const getAvailableDoctorsForAppointment = useCallback((appointment) => {
    if (!appointment) return [];
    const patientLat = appointment.patientLatitude || appointment.patient?.latitude;
    const patientLng = appointment.patientLongitude || appointment.patient?.longitude;

    return doctors
      .filter(doc => doc.isAvailable)
      .map(doc => {
        const distance = patientLat && patientLng && doc.latitude && doc.longitude
          ? calculateDistance(patientLat, patientLng, doc.latitude, doc.longitude)
          : null;
        return {
          ...doc,
          distance: distance !== null ? Number(distance.toFixed(2)) : null,
          matchScore: getDoctorMatchScore(appointment, doc)
        };
      })
      .sort((a, b) => {
        if (a.matchScore !== b.matchScore) return b.matchScore - a.matchScore;
        if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
        if (a.distance !== null) return -1;
        if (b.distance !== null) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [doctors, calculateDistance, getDoctorMatchScore]);

  const fetchNearbyDoctors = useCallback(async (appointment) => {
    if (!appointment) {
      setNearbyDoctors([]);
      return;
    }

    const lat = appointment.patientLatitude || appointment.patient?.latitude;
    const lng = appointment.patientLongitude || appointment.patient?.longitude;
    if (!lat || !lng) {
      setNearbyDoctors([]);
      return;
    }

    setFetchingNearbyDoctors(true);
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        radius: '20',
        disease: appointment.disease || '',
        symptoms: appointment.symptoms || ''
      });
      const response = await fetch(`http://localhost:5000/api/admin/nearby-doctors?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setNearbyDoctors(data.data || []);
      } else {
        setNearbyDoctors([]);
      }
    } catch (error) {
      console.error('Error fetching nearby doctors:', error);
      setNearbyDoctors([]);
    } finally {
      setFetchingNearbyDoctors(false);
    }
  }, []);

  // ==================== ASSIGN DOCTOR FUNCTION ====================
  const assignDoctor = async (appointmentId, doctorId) => {
    if (!doctorId) {
      alert('Please select a doctor');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/appointments/assign-doctor', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ bookingId: appointmentId, doctorId: parseInt(doctorId) })
      });

      const data = await response.json();
      if (data.success) {
        const doctor = doctors.find(d => d.id === parseInt(doctorId));
        addActivityLog('👨‍⚕️ Assignment', `Dr. ${doctor?.name} assigned to appointment #${appointmentId}`, 'success');
        alert('✅ Doctor assigned successfully! The doctor will be notified.');
        setShowAssignModal(false);
        setSelectedDoctorId('');
        setSelectedAppointment(null);
        loadDashboardData();
      } else {
        alert('Failed: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error assigning doctor:', error);
      alert('Error assigning doctor');
    }
  };

  // Load all dashboard data
  const loadDashboardData = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.error('No token found');
        setLoading(false);
        return;
      }

      // Fetch all appointments
      const appointmentsRes = await fetch('http://localhost:5000/api/admin/appointments', {
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      
      if (!appointmentsRes.ok) throw new Error(`Appointments API error: ${appointmentsRes.status}`);
      
      const appointmentsData = await appointmentsRes.json();
      const allAppointments = appointmentsData.data || [];
      setAppointments(allAppointments);

      // Fetch doctors
      const doctorsRes = await fetch('http://localhost:5000/api/admin/users?role=doctor', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const doctorsData = await doctorsRes.json();
      const doctorsList = doctorsData.data || [];
      setDoctors(doctorsList);

      // Fetch patients
      const patientsRes = await fetch('http://localhost:5000/api/admin/users?role=patient', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const patientsData = await patientsRes.json();
      const patientsList = patientsData.data || [];
      setPatients(patientsList);

      // Fetch emergency cases
      const emergency = allAppointments.filter(a => a.emergency === true);
      setEmergencyCases(emergency);

      // Calculate metrics
      const pendingAppointments = allAppointments.filter(a => a.status === 'PENDING');
      const completedAppointments = allAppointments.filter(a => a.status === 'COMPLETED');
      const cancelledAppointments = allAppointments.filter(a => a.status === 'CANCELLED');
      
      // Revenue calculations
      const today = new Date().toDateString();
      const todayApps = allAppointments.filter(a => 
        new Date(a.createdAt).toDateString() === today && a.paymentDone
      );
      const todayRevenue = todayApps.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
      
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - 7);
      const weeklyApps = allAppointments.filter(a => new Date(a.createdAt) >= weekStart && a.paymentDone);
      const weeklyRevenue = weeklyApps.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
      
      const monthStart = new Date();
      monthStart.setDate(1);
      const monthlyApps = allAppointments.filter(a => new Date(a.createdAt) >= monthStart && a.paymentDone);
      const monthlyRevenue = monthlyApps.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
      
      const totalEarnings = allAppointments.filter(a => a.paymentDone).reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
      
      const activeDoctors = doctorsList.filter(d => d.isAvailable).length;
      const totalDoctors = doctorsList.length;
      const occupancyRate = totalDoctors > 0 ? Math.round((activeDoctors / totalDoctors) * 100) : 0;
      
      const completionRate = allAppointments.length > 0 
        ? Math.round((completedAppointments.length / allAppointments.length) * 100) 
        : 0;
      
      const feedbacks = allAppointments.filter(a => a.rating);
      const satisfaction = feedbacks.length > 0 
        ? (feedbacks.reduce((sum, a) => sum + (a.rating || 0), 0) / feedbacks.length).toFixed(1)
        : 0;
      
      // Calculate growth rate
      const lastMonthApps = allAppointments.filter(a => {
        const date = new Date(a.createdAt);
        const lastMonth = new Date();
        lastMonth.setMonth(lastMonth.getMonth() - 1);
        return date >= lastMonth;
      }).length;
      const growthRate = lastMonthApps > 0 ? Math.round((allAppointments.length - lastMonthApps) / lastMonthApps * 100) : 0;

      setMetrics({
        totalPatients: patientsList.length,
        totalDoctors: totalDoctors,
        activeDoctors: activeDoctors,
        totalAppointments: allAppointments.length,
        pendingAppointments: pendingAppointments.length,
        completedAppointments: completedAppointments.length,
        cancelledAppointments: cancelledAppointments.length,
        emergencyAppointments: emergency.length,
        todayRevenue: todayRevenue,
        weeklyRevenue: weeklyRevenue,
        monthlyRevenue: monthlyRevenue,
        occupancyRate: occupancyRate,
        completionRate: completionRate,
        patientSatisfaction: satisfaction,
        totalEarnings: totalEarnings,
        growthRate: growthRate
      });

      // Calculate doctor performance
      const perfData = doctorsList.map(doctor => {
        const doctorApps = allAppointments.filter(a => a.doctorId === doctor.id);
        const completed = doctorApps.filter(a => a.status === 'COMPLETED');
        const ratings = doctorApps.filter(a => a.rating);
        const avgRating = ratings.length > 0 
          ? (ratings.reduce((sum, a) => sum + (a.rating || 0), 0) / ratings.length).toFixed(1)
          : 0;
        const earnings = doctorApps.filter(a => a.paymentDone).reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
        
        return {
          ...doctor,
          totalAppointments: doctorApps.length,
          completedAppointments: completed.length,
          avgRating: avgRating,
          earnings: earnings
        };
      });
      setDoctorPerformance(perfData);

      // Collect feedback reports
      const feedbacksWithDetails = allAppointments
        .filter(a => a.feedback)
        .map(a => ({
          id: a.id,
          patientName: a.patientName,
          doctorName: a.doctor?.name || 'Unknown',
          rating: a.rating,
          feedback: a.feedback,
          date: a.updatedAt
        }));
      setFeedbackReports(feedbacksWithDetails);

      // Calculate revenue data for charts
      const dailyRevenue = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dayApps = allAppointments.filter(a => 
          new Date(a.createdAt).toDateString() === date.toDateString() && a.paymentDone
        );
        dailyRevenue.push({
          date: date.toLocaleDateString('en-US', { weekday: 'short' }),
          amount: dayApps.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0),
          count: dayApps.length
        });
      }
      
      const monthlyRevenueData = [];
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthApps = allAppointments.filter(a => {
          const appDate = new Date(a.createdAt);
          return appDate.getMonth() === date.getMonth() && appDate.getFullYear() === date.getFullYear() && a.paymentDone;
        });
        monthlyRevenueData.push({
          month: date.toLocaleDateString('en-US', { month: 'short' }),
          amount: monthApps.reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0),
          count: monthApps.length
        });
      }
      
      setRevenueData({ daily: dailyRevenue, monthly: monthlyRevenueData });

      // Add notification for pending appointments
      if (pendingAppointments.length > 0) {
        addNotification('New Appointments', `${pendingAppointments.length} appointment(s) pending approval`, '📅');
      }

    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [addNotification]);

  // WebSocket connection for real-time updates
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !user?.id) return;
    
    const ws = new WebSocket('ws://localhost:5000');
    socketRef.current = ws;
    
    ws.onopen = () => {
      console.log('🔌 Admin WebSocket connected');
      ws.send(JSON.stringify({ type: 'register', userId: `admin_${user.id}` }));
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📨 Admin WebSocket:', data.type);
      
      if (data.type === 'NEW_APPOINTMENT') {
        addNotification(
          data.emergency ? '🚨 EMERGENCY' : '📋 New Appointment',
          `${data.patientName} - ${data.disease}`,
          data.emergency ? '🚨' : '📅'
        );
        loadDashboardData();
      }
    };
    
    ws.onerror = (error) => console.error('WebSocket error:', error);
    
    return () => {
      if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
        socketRef.current.close();
      }
    };
  }, [user?.id, addNotification, loadDashboardData]);

  // Initial data load
  useEffect(() => {
    if (authLoading) return;
    loadDashboardData();
    const interval = setInterval(loadDashboardData, 30000);
    return () => clearInterval(interval);
  }, [authLoading, loadDashboardData]);

  useEffect(() => {
    if (!newBookingAlert) return;
    addNotification(
      'Live Request',
      newBookingAlert.patientName
        ? `New request from ${newBookingAlert.patientName}`
        : 'A new patient request has arrived',
      '📍'
    );
  }, [newBookingAlert, addNotification]);

  useEffect(() => {
    if (!selectedAppointment) return;
    const available = getAvailableDoctorsForAppointment(selectedAppointment);
    setSelectedDoctorId(String(available[0]?.id || ''));
    fetchNearbyDoctors(selectedAppointment);
  }, [selectedAppointment, getAvailableDoctorsForAppointment, fetchNearbyDoctors]);

  // Create Doctor
  const createDoctor = async () => {
    if (!newDoctorData.name || !newDoctorData.email || !newDoctorData.password) {
      alert('Name, email, and password are required to add a doctor');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/admin/doctors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newDoctorData.name,
          email: newDoctorData.email,
          password: newDoctorData.password,
          phone: newDoctorData.phone,
          specialization: newDoctorData.specialization,
          latitude: newDoctorData.latitude ? parseFloat(newDoctorData.latitude) : null,
          longitude: newDoctorData.longitude ? parseFloat(newDoctorData.longitude) : null,
          isAvailable: newDoctorData.isAvailable
        })
      });

      const data = await response.json();
      if (data.success) {
        addActivityLog('➕ Doctor Added', `Dr. ${data.data.name} added successfully`, 'success');
        alert('Doctor added successfully');
        setShowAddDoctorModal(false);
        setNewDoctorData({ name: '', email: '', password: '', phone: '', specialization: '', latitude: '', longitude: '', isAvailable: true });
        loadDashboardData();
      } else {
        alert('Failed to add doctor: ' + (data.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error creating doctor:', error);
      alert('Error creating doctor');
    }
  };

  // Cancel appointment
  const cancelAppointment = async (appointmentId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/appointments/${appointmentId}/cancel`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ reason: 'Cancelled by admin', cancelledBy: 'admin' })
      });

      const data = await response.json();
      if (data.success) {
        addActivityLog('❌ Cancellation', `Appointment #${appointmentId} cancelled`, 'warning');
        alert('✅ Appointment cancelled successfully');
        loadDashboardData();
      } else {
        alert('Failed to cancel appointment');
      }
    } catch (error) {
      console.error('Error cancelling appointment:', error);
      alert('Error cancelling appointment');
    }
  };

  const getStatusBadge = (status) => {
    const statusMap = {
      'PENDING': { text: 'Pending Admin', icon: '⏳', color: '#f59e0b', bg: '#fef3c7' },
      'ASSIGNED': { text: 'Doctor Assigned', icon: '👨‍⚕️', color: '#3b82f6', bg: '#dbeafe' },
      'CONFIRMED': { text: 'Confirmed', icon: '✅', color: '#10b981', bg: '#d1fae5' },
      'ONGOING': { text: 'Doctor En Route', icon: '🚗', color: '#06b6d4', bg: '#cffafe' },
      'COMPLETED': { text: 'Visit Completed', icon: '🏥', color: '#059669', bg: '#d1fae5' },
      'CANCELLED': { text: 'Cancelled', icon: '❌', color: '#ef4444', bg: '#fee2e2' }
    };
    return statusMap[status] || { text: status, icon: '📋', color: '#6b7280', bg: '#f3f4f6' };
  };

  const getRelativeTime = (dateString) => {
    if (!dateString) return 'Unknown';
    const diff = Math.floor((new Date() - new Date(dateString)) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff} min ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)} hours ago`;
    return `${Math.floor(diff / 1440)} days ago`;
  };

  const formatTime = () => currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formatDate = () => currentTime.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const pendingAppointments = appointments.filter(a => a.status === 'PENDING');
  
  // Filter appointments
  const filteredAppointments = appointments.filter(app => {
    if (statusFilter !== 'all' && app.status !== statusFilter) return false;
    if (dateFilter === 'today') {
      return new Date(app.createdAt).toDateString() === new Date().toDateString();
    }
    if (dateFilter === 'week') {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      return new Date(app.createdAt) >= weekAgo;
    }
    if (dateFilter === 'month') {
      const monthAgo = new Date();
      monthAgo.setMonth(monthAgo.getMonth() - 1);
      return new Date(app.createdAt) >= monthAgo;
    }
    if (searchQuery) {
      return app.patientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             app.doctor?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             app.disease?.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const filteredDoctors = doctors.filter(doc => {
    if (searchQuery) {
      return doc.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             (doc.specialization || '').toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const filteredPatients = patients.filter(pat => {
    if (searchQuery) {
      return pat.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
             pat.email?.toLowerCase().includes(searchQuery.toLowerCase());
    }
    return true;
  });

  const getSatisfactionEmoji = (rating) => {
    const numRating = parseFloat(rating);
    if (numRating >= 4.5) return '🌟 Excellent';
    if (numRating >= 4) return '😊 Good';
    if (numRating >= 3) return '👍 Average';
    if (numRating >= 2) return '😐 Below Average';
    return '😞 Poor';
  };

  const recommendedDoctors = selectedAppointment ? (nearbyDoctors.length > 0 ? nearbyDoctors : getAvailableDoctorsForAppointment(selectedAppointment)) : [];

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.loadingSpinner}></div>
        <p>Loading Admin Dashboard...</p>
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🏥</span>
          <span className={styles.logoText}>Jeeva Health</span>
          <span className={styles.adminBadge}>Admin</span>
        </div>

        <nav className={styles.nav}>
          <button className={`${styles.navItem} ${activeTab === 'dashboard' ? styles.active : ''}`} onClick={() => setActiveTab('dashboard')}>
            <span className={styles.navIcon}>📊</span> Dashboard
          </button>
          <button className={`${styles.navItem} ${activeTab === 'pending' ? styles.active : ''}`} onClick={() => setActiveTab('pending')}>
            <span className={styles.navIcon}>⏳</span> Pending Requests
            {pendingAppointments.length > 0 && <span className={styles.navBadge}>{pendingAppointments.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'doctor-tracker' ? styles.active : ''}`} onClick={() => setActiveTab('doctor-tracker')}>
            <span className={styles.navIcon}>🗺️</span> Doctor Tracker
            <span className={styles.navBadge}>{doctors.filter(d => d.isAvailable).length}</span>
          </button>
          <button className={`${styles.navItem} ${activeTab === 'appointments' ? styles.active : ''}`} onClick={() => setActiveTab('appointments')}>
            <span className={styles.navIcon}>📅</span> All Appointments
          </button>
          <button className={`${styles.navItem} ${activeTab === 'doctors' ? styles.active : ''}`} onClick={() => setActiveTab('doctors')}>
            <span className={styles.navIcon}>👨‍⚕️</span> Doctors
          </button>
          <button className={`${styles.navItem} ${activeTab === 'patients' ? styles.active : ''}`} onClick={() => setActiveTab('patients')}>
            <span className={styles.navIcon}>👥</span> Patients
          </button>
          <button className={`${styles.navItem} ${activeTab === 'emergency' ? styles.active : ''}`} onClick={() => setActiveTab('emergency')}>
            <span className={styles.navIcon}>🚨</span> Emergency Cases
            {emergencyCases.length > 0 && <span className={styles.emergencyBadge}>{emergencyCases.length}</span>}
          </button>
          <button className={`${styles.navItem} ${activeTab === 'reports' ? styles.active : ''}`} onClick={() => setActiveTab('reports')}>
            <span className={styles.navIcon}>📈</span> Reports
          </button>
          <button className={`${styles.navItem} ${activeTab === 'activity' ? styles.active : ''}`} onClick={() => setActiveTab('activity')}>
            <span className={styles.navIcon}>📝</span> Activity Log
          </button>
          <button className={styles.navItem} onClick={logout}>
            <span className={styles.navIcon}>🚪</span> Logout
          </button>
        </nav>

        <div className={styles.userInfo}>
          <div className={styles.userAvatar}>
            <img src={`https://ui-avatars.com/api/?name=${user?.name || 'Admin'}&background=1e40af&color=fff`} alt="Admin" />
          </div>
          <div className={styles.userDetails}>
            <div className={styles.userName}>{user?.name || 'Admin User'}</div>
            <div className={styles.userRole}>Super Administrator</div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className={styles.main}>
        {/* Header */}
        <header className={styles.header}>
          <div className={styles.pageHeader}>
            <h1>Admin Control Center</h1>
            <div className={styles.datetime}>
              <span className={styles.date}>{formatDate()}</span>
              <span className={styles.time}>{formatTime()}</span>
            </div>
          </div>

          <div className={styles.headerActions}>
            <div className={styles.searchBar}>
              <span className={styles.searchIcon}>🔍</span>
              <input 
                type="text" 
                placeholder="Search patients, doctors, appointments..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
              />
            </div>
            
            <div className={styles.notificationBell} onClick={() => setShowNotifications(!showNotifications)}>
              <span>🔔</span>
              {notifications.filter(n => !n.read).length > 0 && (
                <span className={styles.notifCount}>{notifications.filter(n => !n.read).length}</span>
              )}
            </div>
            <div className={styles.profileAvatar}>
              <img src={`https://ui-avatars.com/api/?name=${user?.name || 'Admin'}&background=3b82f6&color=fff`} alt="Profile" />
            </div>
          </div>
        </header>

        {/* Notifications Dropdown */}
        {showNotifications && (
          <div className={styles.notifDropdown}>
            <div className={styles.notifHeader}>
              <h4>Notifications</h4>
              <button onClick={() => setNotifications([])}>Clear All</button>
            </div>
            <div className={styles.notifList}>
              {notifications.length === 0 ? (
                <div className={styles.emptyNotif}>No new notifications</div>
              ) : (
                notifications.map(notif => (
                  <div key={notif.id} className={`${styles.notifItem} ${!notif.read ? styles.unread : ''}`}>
                    <div className={styles.notifIcon}>{notif.icon}</div>
                    <div className={styles.notifContent}>
                      <div className={styles.notifTitle}>{notif.title}</div>
                      <div className={styles.notifMessage}>{notif.message}</div>
                      <div className={styles.notifTime}>{notif.time}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Dashboard Tab - Keep your existing dashboard code */}
        {activeTab === 'dashboard' && (
          <>
            {/* Live Stats Banner */}
            <div className={styles.liveStatsBanner}>
              <div className={styles.liveStatsTitle}>
                <span className={styles.pulseDot}></span>
                LIVE PLATFORM STATUS
              </div>
              <div className={styles.liveStatsGrid}>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>🟢</span>
                  <div className={styles.liveStatInfo}>
                    <div className={styles.liveStatValue}>{liveStats.onlineDoctors}</div>
                    <div className={styles.liveStatLabel}>Doctors Online</div>
                  </div>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>🚗</span>
                  <div className={styles.liveStatInfo}>
                    <div className={styles.liveStatValue}>{liveStats.activeVisits}</div>
                    <div className={styles.liveStatLabel}>Active Visits</div>
                  </div>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>⏳</span>
                  <div className={styles.liveStatInfo}>
                    <div className={styles.liveStatValue}>{liveStats.waitingPatients}</div>
                    <div className={styles.liveStatLabel}>Waiting Patients</div>
                  </div>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>📅</span>
                  <div className={styles.liveStatInfo}>
                    <div className={styles.liveStatValue}>{liveStats.todayVisits}</div>
                    <div className={styles.liveStatLabel}>Today's Visits</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className={styles.statsGrid}>
              <div className={styles.statCard} onClick={() => setActiveTab('patients')}>
                <div className={styles.statIcon}>👥</div>
                <div className={styles.statValue}>{metrics.totalPatients}</div>
                <div className={styles.statLabel}>Total Patients</div>
                <div className={styles.statTrend}>+{metrics.growthRate}% this month</div>
              </div>
              
              <div className={styles.statCard} onClick={() => setActiveTab('emergency')}>
                <div className={styles.statIcon}>🚨</div>
                <div className={styles.statValue}>{metrics.emergencyAppointments}</div>
                <div className={styles.statLabel}>Emergency Cases</div>
                <div className={styles.statTrend}>Requires attention</div>
              </div>
              
              <div className={styles.statCard} onClick={() => setActiveTab('doctors')}>
                <div className={styles.statIcon}>👨‍⚕️</div>
                <div className={styles.statValue}>{metrics.activeDoctors}/{metrics.totalDoctors}</div>
                <div className={styles.statLabel}>Active Doctors</div>
                <div className={styles.statTrend}>Occupancy: {metrics.occupancyRate}%</div>
              </div>
              
              <div className={styles.statCard}>
                <div className={styles.statIcon}>📅</div>
                <div className={styles.statValue}>{metrics.totalAppointments}</div>
                <div className={styles.statLabel}>Total Appointments</div>
                <div className={styles.statTrend}>{metrics.completedAppointments} completed</div>
              </div>
              
              <div className={styles.statCard} onClick={() => setShowAnalyticsModal(true)}>
                <div className={styles.statIcon}>💰</div>
                <div className={styles.statValue}>₹{metrics.todayRevenue.toLocaleString()}</div>
                <div className={styles.statLabel}>Today's Revenue</div>
                <div className={styles.statTrend}>Monthly: ₹{metrics.monthlyRevenue.toLocaleString()}</div>
              </div>
              
              <div className={styles.statCard}>
                <div className={styles.statIcon}>⭐</div>
                <div className={styles.statValue}>{metrics.patientSatisfaction}</div>
                <div className={styles.statLabel}>Patient Satisfaction</div>
                <div className={styles.statTrend}>{getSatisfactionEmoji(metrics.patientSatisfaction)}</div>
              </div>
            </div>

            {/* Charts Section */}
            <div className={styles.chartsSection}>
              <div className={styles.chartCard}>
                <h3>Weekly Revenue</h3>
                <div className={styles.barChart}>
                  {revenueData.daily.map((day, idx) => (
                    <div key={idx} className={styles.barWrapper}>
                      <div className={styles.barLabel}>{day.date}</div>
                      <div className={styles.barContainer}>
                        <div className={styles.bar} style={{ height: `${Math.min((day.amount / 10000) * 100, 100)}%` }}></div>
                        <div className={styles.barValue}>₹{day.amount.toLocaleString()}</div>
                      </div>
                      <div className={styles.barCount}>{day.count} visits</div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className={styles.chartCard}>
                <h3>Monthly Revenue Trend</h3>
                <div className={styles.lineChart}>
                  {revenueData.monthly.map((month, idx) => (
                    <div key={idx} className={styles.linePoint}>
                      <div className={styles.lineLabel}>{month.month}</div>
                      <div className={styles.lineBar} style={{ height: `${Math.min((month.amount / 50000) * 100, 100)}%` }}></div>
                      <div className={styles.lineValue}>₹{Math.round(month.amount / 1000)}k</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className={styles.quickStatsSection}>
              <h3>Platform Performance</h3>
              <div className={styles.quickStatsGrid}>
                <div className={styles.quickStatCard}>
                  <div className={styles.quickStatIcon}>✅</div>
                  <div className={styles.quickStatInfo}>
                    <div className={styles.quickStatValue}>{metrics.completionRate}%</div>
                    <div className={styles.quickStatLabel}>Completion Rate</div>
                    <div className={styles.quickStatProgress}>
                      <div className={styles.progressBar} style={{ width: `${metrics.completionRate}%` }}></div>
                    </div>
                  </div>
                </div>
                <div className={styles.quickStatCard}>
                  <div className={styles.quickStatIcon}>💰</div>
                  <div className={styles.quickStatInfo}>
                    <div className={styles.quickStatValue}>₹{metrics.totalEarnings.toLocaleString()}</div>
                    <div className={styles.quickStatLabel}>Total Earnings</div>
                  </div>
                </div>
                <div className={styles.quickStatCard}>
                  <div className={styles.quickStatIcon}>⭐</div>
                  <div className={styles.quickStatInfo}>
                    <div className={styles.quickStatValue}>{feedbackReports.length}</div>
                    <div className={styles.quickStatLabel}>Total Feedbacks</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Feedback */}
            {feedbackReports.length > 0 && (
              <div className={styles.sectionCard}>
                <div className={styles.sectionHeader}>
                  <h2>Recent Patient Feedback</h2>
                  <button onClick={() => setActiveTab('reports')}>View All →</button>
                </div>
                <div className={styles.recentFeedbackGrid}>
                  {feedbackReports.slice(0, 3).map(feedback => (
                    <div key={feedback.id} className={styles.recentFeedbackCard}>
                      <div className={styles.recentFeedbackHeader}>
                        <div className={styles.recentFeedbackPatient}>{feedback.patientName}</div>
                        <div className={styles.recentFeedbackRating}>{'⭐'.repeat(feedback.rating)}</div>
                      </div>
                      <div className={styles.recentFeedbackDoctor}>Dr. {feedback.doctorName}</div>
                      <div className={styles.recentFeedbackText}>"{feedback.feedback.substring(0, 100)}..."</div>
                      <div className={styles.recentFeedbackDate}>{getRelativeTime(feedback.date)}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pending Appointments */}
            <div className={styles.sectionCard}>
              <div className={styles.sectionHeader}>
                <h2>Pending Appointments ({pendingAppointments.length})</h2>
                <button onClick={() => setActiveTab('pending')}>View All →</button>
              </div>
              {pendingAppointments.length === 0 ? (
                <div className={styles.emptyState}>No pending appointments</div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Patient</th>
                      <th>Disease</th>
                      <th>Phone</th>
                      <th>Emergency</th>
                      <th>Requested</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingAppointments.slice(0, 5).map(app => (
                      <tr key={app.id}>
                        <td>{app.patientName}</td>
                        <td>{app.disease}</td>
                        <td>{app.patientPhone}</td>
                        <td>{app.emergency ? '🚨 Emergency' : 'No'}</td>
                        <td>{getRelativeTime(app.createdAt)}</td>
                        <td>
                          <button 
                            className={styles.assignBtn}
                            onClick={() => {
                              setSelectedAppointment(app);
                              setShowAssignModal(true);
                            }}
                          >
                            Assign Doctor
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {/* DOCTOR TRACKER TAB */}
        {activeTab === 'doctor-tracker' && (
          <div className={styles.fullTableCard}>
            <h2>🗺️ Doctor Location Tracker</h2>
            <div className={styles.infoBanner}>
              <span className={styles.infoIcon}>📍</span>
              <span>Showing all available doctors and their locations. Green = Available, Red = Busy</span>
            </div>
            
            <div className={styles.doctorsMapContainer}>
              <h3>Doctors Map View</h3>
              <div className={styles.mapPlaceholder}>
                {doctors.filter(d => d.latitude && d.longitude).length > 0 ? (
                  <div className={styles.doctorsLocationGrid}>
                    {doctors.map(doctor => (
                      <div key={doctor.id} className={styles.doctorLocationCard}>
                        <div className={styles.doctorLocationHeader}>
                          <span className={doctor.isAvailable ? styles.greenDot : styles.redDot}></span>
                          <strong>Dr. {doctor.name}</strong>
                        </div>
                        <div className={styles.doctorLocationInfo}>
                          <p>📍 {doctor.specialization || 'General Physician'}</p>
                          <p>📞 {doctor.phone || 'N/A'}</p>
                          <p>📧 {doctor.email}</p>
                          <p>🗺️ Lat: {doctor.latitude?.toFixed(4) || 'N/A'}, Lng: {doctor.longitude?.toFixed(4) || 'N/A'}</p>
                          <p className={doctor.isAvailable ? styles.availableText : styles.busyText}>
                            {doctor.isAvailable ? '✅ Available' : '❌ Busy'}
                          </p>
                        </div>
                        <button 
                          className={styles.viewOnMapBtn}
                          onClick={() => {
                            setSelectedDoctor(doctor);
                            setShowDoctorDetailsModal(true);
                          }}
                        >
                          View Details
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={styles.emptyState}>No doctors with location data available</div>
                )}
              </div>
            </div>

            <h3>All Doctors List</h3>
            <table className={styles.fullTable}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Specialization</th>
                  <th>Phone</th>
                  <th>Location (Lat, Lng)</th>
                  <th>Status</th>
                  <th>Distance to Patient</th>
                </tr>
              </thead>
              <tbody>
                {doctors.map(doc => {
                  const nearestPatient = pendingAppointments[0];
                  let distanceToPatient = null;
                  if (nearestPatient && doc.latitude && doc.longitude && nearestPatient.patientLatitude && nearestPatient.patientLongitude) {
                    distanceToPatient = calculateDistance(
                      doc.latitude, doc.longitude,
                      nearestPatient.patientLatitude, nearestPatient.patientLongitude
                    );
                  }
                  return (
                    <tr key={doc.id}>
                      <td>#{doc.id}</td>
                      <td>Dr. {doc.name}</td>
                      <td>{doc.specialization || 'General Physician'}</td>
                      <td>{doc.phone || '-'}</td>
                      <td>{doc.latitude && doc.longitude ? `${doc.latitude.toFixed(4)}, ${doc.longitude.toFixed(4)}` : 'Not set'}</td>
                      <td>
                        <span className={doc.isAvailable ? styles.activeStatus : styles.inactiveStatus}>
                          {doc.isAvailable ? 'Available' : 'Busy'}
                        </span>
                      </td>
                      <td>
                        {distanceToPatient ? (
                          <span className={distanceToPatient <= 5 ? styles.nearbyBadge : styles.farBadge}>
                            {distanceToPatient.toFixed(1)} km {distanceToPatient <= 5 ? '📍 Nearby' : '🚗 Far'}
                          </span>
                        ) : 'N/A'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pending Tab */}
        {activeTab === 'pending' && (
          <div className={styles.fullTableCard}>
            <h2>Pending Appointment Requests ({pendingAppointments.length})</h2>
            {pendingAppointments.length === 0 ? (
              <div className={styles.emptyState}>No pending appointments</div>
            ) : (
              <table className={styles.fullTable}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Patient</th>
                    <th>Disease</th>
                    <th>Phone</th>
                    <th>Address</th>
                    <th>Emergency</th>
                    <th>Requested</th>
                    <th>Nearby Doctors</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingAppointments.map(app => {
                    const nearby = doctors.filter(doc => {
                      if (!doc.isAvailable || !doc.latitude || !doc.longitude) return false;
                      const dist = calculateDistance(
                        app.patientLatitude, app.patientLongitude,
                        doc.latitude, doc.longitude
                      );
                      return dist <= 20;
                    });
                    return (
                      <tr key={app.id}>
                        <td>#{app.id}</td>
                        <td>{app.patientName}</td>
                        <td>{app.disease}</td>
                        <td>{app.patientPhone}</td>
                        <td>{app.patientAddress}</td>
                        <td>{app.emergency ? '🚨 Yes' : 'No'}</td>
                        <td>{getRelativeTime(app.createdAt)}</td>
                        <td>
                          <span className={styles.nearbyCountBadge}>
                            {nearby.length} doctors nearby
                          </span>
                        </td>
                        <td>
                          <button 
                            className={styles.assignBtn}
                            onClick={() => {
                              setSelectedAppointment(app);
                              setShowAssignModal(true);
                            }}
                          >
                            View & Assign
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Appointments Tab */}
        {activeTab === 'appointments' && (
          <div className={styles.fullTableCard}>
            <h2>All Appointments ({filteredAppointments.length})</h2>
            <div className={styles.filterGroup}>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={styles.filterSelect}>
                <option value="all">All Status</option>
                <option value="PENDING">Pending</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            <table className={styles.fullTable}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Patient</th>
                  <th>Doctor</th>
                  <th>Disease</th>
                  <th>Status</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredAppointments.map(app => {
                  const status = getStatusBadge(app.status);
                  return (
                    <tr key={app.id}>
                      <td>#{app.id}</td>
                      <td>{app.patientName}</td>
                      <td>{app.doctor?.name || 'Not assigned'}</td>
                      <td>{app.disease}</td>
                      <td><span className={styles.statusChip} style={{ background: status.bg, color: status.color }}>{status.icon} {status.text}</span></td>
                      <td>₹{app.amount}</td>
                      <td>{app.paymentDone ? 'Paid' : 'Pending'}</td>
                      <td>{new Date(app.createdAt).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Doctors Tab */}
        {activeTab === 'doctors' && (
          <div className={styles.fullTableCard}>
            <div className={styles.tabHeader}>
              <h2>Registered Doctors ({filteredDoctors.length})</h2>
              <button className={styles.addDoctorBtn} onClick={() => setShowAddDoctorModal(true)}>+ Add Doctor</button>
            </div>
            <table className={styles.fullTable}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Specialization</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Location</th>
                  <th>Appointments</th>
                  <th>Rating</th>
                  <th>Earnings</th>
                </tr>
              </thead>
              <tbody>
                {filteredDoctors.map(doc => {
                  const perf = doctorPerformance.find(p => p.id === doc.id);
                  return (
                    <tr key={doc.id} onClick={() => {
                      setSelectedDoctor(doc);
                      setShowDoctorDetailsModal(true);
                    }} style={{ cursor: 'pointer' }}>
                      <td>#{doc.id}</td>
                      <td>Dr. {doc.name}</td>
                      <td>{doc.specialization || 'General Physician'}</td>
                      <td>{doc.phone}</td>
                      <td>{doc.email}</td>
                      <td><span className={doc.isAvailable ? styles.activeStatus : styles.inactiveStatus}>{doc.isAvailable ? 'Available' : 'Busy'}</span></td>
                      <td>{doc.latitude && doc.longitude ? `${doc.latitude.toFixed(4)}, ${doc.longitude.toFixed(4)}` : 'Unknown'}</td>
                      <td>{perf?.totalAppointments || 0}</td>
                      <td>{perf?.avgRating || 0} ⭐</td>
                      <td>₹{(perf?.earnings || 0).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Patients Tab */}
        {activeTab === 'patients' && (
          <div className={styles.fullTableCard}>
            <h2>Registered Patients ({filteredPatients.length})</h2>
            <table className={styles.fullTable}>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th>Appointments</th>
                  <th>Total Spent</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {filteredPatients.map(pat => {
                  const patientApps = appointments.filter(a => a.patientId === pat.id);
                  const totalSpent = patientApps.filter(a => a.paymentDone).reduce((sum, a) => sum + (parseFloat(a.amount) || 0), 0);
                  return (
                    <tr key={pat.id} onClick={() => {
                      setSelectedPatient(pat);
                      setShowPatientDetailsModal(true);
                    }} style={{ cursor: 'pointer' }}>
                      <td>#{pat.id}</td>
                      <td>{pat.name}</td>
                      <td>{pat.phone || '-'}</td>
                      <td>{pat.email}</td>
                      <td>{patientApps.length}</td>
                      <td>₹{totalSpent.toLocaleString()}</td>
                      <td>{new Date(pat.createdAt).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Emergency Tab */}
        {activeTab === 'emergency' && (
          <div className={styles.fullTableCard}>
            <h2>Emergency Cases ({emergencyCases.length})</h2>
            {emergencyCases.length === 0 ? (
              <div className={styles.emptyState}>No emergency cases</div>
            ) : (
              <div className={styles.emergencyGrid}>
                {emergencyCases.map(emergency => (
                  <div key={emergency.id} className={styles.emergencyCard}>
                    <div className={styles.emergencyHeader}>🚨 URGENT CASE</div>
                    <p><strong>Patient:</strong> {emergency.patientName}</p>
                    <p><strong>Disease:</strong> {emergency.disease}</p>
                    <p><strong>Phone:</strong> {emergency.patientPhone}</p>
                    <p><strong>Address:</strong> {emergency.patientAddress}</p>
                    <button className={styles.assignBtn} onClick={() => {
                      setSelectedAppointment(emergency);
                      setShowAssignModal(true);
                    }}>Assign Doctor</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reports Tab */}
        {activeTab === 'reports' && (
          <div className={styles.reportsContainer}>
            <h2>Reports & Analytics</h2>
            <div className={styles.reportsGrid}>
              <div className={styles.reportCard}>
                <div className={styles.reportIcon}>💰</div>
                <div className={styles.reportValue}>₹{metrics.totalEarnings.toLocaleString()}</div>
                <div className={styles.reportLabel}>Total Earnings</div>
              </div>
              <div className={styles.reportCard}>
                <div className={styles.reportIcon}>⭐</div>
                <div className={styles.reportValue}>{feedbackReports.length}</div>
                <div className={styles.reportLabel}>Total Feedbacks</div>
              </div>
              <div className={styles.reportCard}>
                <div className={styles.reportIcon}>📊</div>
                <div className={styles.reportValue}>{metrics.completionRate}%</div>
                <div className={styles.reportLabel}>Completion Rate</div>
              </div>
            </div>
            
            <div className={styles.sectionCard}>
              <h3>Patient Feedback</h3>
              {feedbackReports.map(feedback => (
                <div key={feedback.id} className={styles.feedbackCard}>
                  <strong>{feedback.patientName}</strong> - {feedback.rating}/5 ⭐<br />
                  <em>"{feedback.feedback}"</em><br />
                  <small>Dr. {feedback.doctorName}</small>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Activity Tab */}
        {activeTab === 'activity' && (
          <div className={styles.fullTableCard}>
            <h2>Activity Log ({activityLog.length})</h2>
            <div className={styles.activityLogList}>
              {activityLog.map(activity => (
                <div key={activity.id} className={styles.activityLogItem}>
                  <div>{new Date(activity.timestamp).toLocaleString()}</div>
                  <div className={styles.activityLogType}>{activity.action}</div>
                  <div>{activity.details}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Add Doctor Modal */}
      {showAddDoctorModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAddDoctorModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Add New Doctor</h3>
              <button onClick={() => setShowAddDoctorModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label>Name *</label>
                <input type="text" value={newDoctorData.name} onChange={(e) => setNewDoctorData({ ...newDoctorData, name: e.target.value })} placeholder="Doctor name" />
              </div>
              <div className={styles.formGroup}>
                <label>Email *</label>
                <input type="email" value={newDoctorData.email} onChange={(e) => setNewDoctorData({ ...newDoctorData, email: e.target.value })} placeholder="Doctor email" />
              </div>
              <div className={styles.formGroup}>
                <label>Password *</label>
                <input type="password" value={newDoctorData.password} onChange={(e) => setNewDoctorData({ ...newDoctorData, password: e.target.value })} placeholder="Password" />
              </div>
              <div className={styles.formGroup}>
                <label>Phone</label>
                <input type="text" value={newDoctorData.phone} onChange={(e) => setNewDoctorData({ ...newDoctorData, phone: e.target.value })} placeholder="Phone number" />
              </div>
              <div className={styles.formGroup}>
                <label>Specialization</label>
                <input type="text" value={newDoctorData.specialization} onChange={(e) => setNewDoctorData({ ...newDoctorData, specialization: e.target.value })} placeholder="Specialization" />
              </div>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>Latitude</label>
                  <input type="text" value={newDoctorData.latitude} onChange={(e) => setNewDoctorData({ ...newDoctorData, latitude: e.target.value })} placeholder="Latitude (e.g., 12.9716)" />
                </div>
                <div className={styles.formGroup}>
                  <label>Longitude</label>
                  <input type="text" value={newDoctorData.longitude} onChange={(e) => setNewDoctorData({ ...newDoctorData, longitude: e.target.value })} placeholder="Longitude (e.g., 77.5946)" />
                </div>
              </div>
              <div className={styles.checkboxGroup}>
                <label>
                  <input type="checkbox" checked={newDoctorData.isAvailable} onChange={(e) => setNewDoctorData({ ...newDoctorData, isAvailable: e.target.checked })} />
                  Doctor is available
                </label>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button onClick={() => setShowAddDoctorModal(false)}>Cancel</button>
              <button onClick={createDoctor}>Create Doctor</button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {showAssignModal && selectedAppointment && (
        <div className={styles.modalOverlay} onClick={() => setShowAssignModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Assign Doctor - Nearby Doctors</h3>
              <button onClick={() => setShowAssignModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <p><strong>Patient:</strong> {selectedAppointment.patientName}</p>
              <p><strong>Disease:</strong> {selectedAppointment.disease}</p>
              <p><strong>Symptoms:</strong> {selectedAppointment.symptoms || 'Not specified'}</p>
              <p><strong>Phone:</strong> {selectedAppointment.patientPhone}</p>
              <p><strong>Address:</strong> {selectedAppointment.patientAddress}</p>
              <p><strong>Location:</strong> {selectedAppointment.patientLatitude && selectedAppointment.patientLongitude ? `${selectedAppointment.patientLatitude.toFixed(4)}, ${selectedAppointment.patientLongitude.toFixed(4)}` : 'Not provided'}</p>
              
              {fetchingNearbyDoctors && (
                <div className={styles.loadingHint}>Finding nearest available doctors around the patient...</div>
              )}
              
              <div className={styles.modalSection}>
                <div className={styles.modalSectionHeader}>
                  <label><strong>Nearby Doctors (sorted by distance)</strong></label>
                  {recommendedDoctors.length > 0 && (
                    <button
                      type="button"
                      className={styles.nearestBtn}
                      onClick={() => setSelectedDoctorId(String(recommendedDoctors[0]?.id || ''))}
                    >
                      Select Nearest
                    </button>
                  )}
                </div>
                <select
                  className={styles.doctorSelect}
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                >
                  <option value="">Select a doctor</option>
                  {recommendedDoctors.map(doc => (
                    <option key={doc.id} value={doc.id}>
                      Dr. {doc.name} - {doc.specialization || 'General Physician'}
                      {doc.distance !== null ? ` (${doc.distance} km)` : ''}
                      {doc.matchScore >= 90 ? ' ✓ Best match' : doc.matchScore >= 50 ? ' ✓ Match' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.doctorListPreview}>
                <h4>Available Doctors List</h4>
                {recommendedDoctors.slice(0, 5).map(doc => (
                  <div key={doc.id} className={styles.doctorCard}>
                    <div className={styles.doctorCardHeader}>
                      <span>Dr. {doc.name}</span>
                      <span className={doc.isAvailable ? styles.statusAvailable : styles.statusBusy}>
                        {doc.isAvailable ? 'Available' : 'Busy'}
                      </span>
                    </div>
                    <div className={styles.doctorCardBody}>
                      <p>📋 {doc.specialization || 'General Physician'}</p>
                      <p>⭐ Rating: {doc.rating || 'N/A'}</p>
                      <p>📍 Distance: {doc.distance !== null ? `${doc.distance} km` : 'Location not available'}</p>
                      <p>📞 {doc.phone || 'No phone'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button onClick={() => setShowAssignModal(false)}>Cancel</button>
              <button onClick={() => assignDoctor(selectedAppointment.id, selectedDoctorId)}>Assign Doctor</button>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Details Modal */}
      {showDoctorDetailsModal && selectedDoctor && (
        <div className={styles.modalOverlay} onClick={() => setShowDoctorDetailsModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Doctor Details</h3>
              <button onClick={() => setShowDoctorDetailsModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <p><strong>Name:</strong> Dr. {selectedDoctor.name}</p>
              <p><strong>Specialization:</strong> {selectedDoctor.specialization || 'General Physician'}</p>
              <p><strong>Email:</strong> {selectedDoctor.email}</p>
              <p><strong>Phone:</strong> {selectedDoctor.phone || 'N/A'}</p>
              <p><strong>Status:</strong> {selectedDoctor.isAvailable ? 'Available' : 'Busy'}</p>
              <p><strong>Rating:</strong> {selectedDoctor.rating || 'N/A'} ⭐</p>
              <p><strong>Location:</strong> {selectedDoctor.latitude && selectedDoctor.longitude ? `${selectedDoctor.latitude.toFixed(4)}, ${selectedDoctor.longitude.toFixed(4)}` : 'Not set'}</p>
              {selectedDoctor.latitude && selectedDoctor.longitude && (
                <div style={{ height: '200px', marginTop: '10px' }}>
                  <FreeMap
                    doctorLocation={{ lat: selectedDoctor.latitude, lng: selectedDoctor.longitude }}
                    showRoute={false}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Patient Details Modal */}
      {showPatientDetailsModal && selectedPatient && (
        <div className={styles.modalOverlay} onClick={() => setShowPatientDetailsModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Patient Details</h3>
              <button onClick={() => setShowPatientDetailsModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <p><strong>Name:</strong> {selectedPatient.name}</p>
              <p><strong>Email:</strong> {selectedPatient.email}</p>
              <p><strong>Phone:</strong> {selectedPatient.phone || 'N/A'}</p>
              <p><strong>Registered:</strong> {new Date(selectedPatient.createdAt).toLocaleDateString()}</p>
              <p><strong>Location:</strong> {selectedPatient.latitude && selectedPatient.longitude ? `${selectedPatient.latitude.toFixed(4)}, ${selectedPatient.longitude.toFixed(4)}` : 'Not set'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Analytics Modal */}
      {showAnalyticsModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAnalyticsModal(false)}>
          <div className={styles.modalLarge} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Analytics Report</h3>
              <button onClick={() => setShowAnalyticsModal(false)}>✕</button>
            </div>
            <div className={styles.modalBody}>
              <h4>Revenue Summary</h4>
              <p>Today: ₹{metrics.todayRevenue.toLocaleString()}</p>
              <p>This Week: ₹{metrics.weeklyRevenue.toLocaleString()}</p>
              <p>This Month: ₹{metrics.monthlyRevenue.toLocaleString()}</p>
              <p>Total: ₹{metrics.totalEarnings.toLocaleString()}</p>
              <h4>Appointments</h4>
              <p>Total: {metrics.totalAppointments}</p>
              <p>Completed: {metrics.completedAppointments}</p>
              <p>Pending: {metrics.pendingAppointments}</p>
              <p>Cancelled: {metrics.cancelledAppointments}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;