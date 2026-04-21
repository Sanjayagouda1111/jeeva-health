const { User, Appointment, Notification, Payment } = require('../models');
const { Op } = require('sequelize');

// Helper functions
function calculateDistance(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function getMatchScore(disease, symptoms, doctor) {
  if (!doctor || !doctor.specialization) return 0;
  const lowerSpecialty = doctor.specialization.toLowerCase();
  const combinedText = `${disease || ''} ${symptoms || ''}`.toLowerCase();
  
  if (combinedText.includes(lowerSpecialty)) return 100;
  if (lowerSpecialty.includes('general')) return 60;
  if (lowerSpecialty.includes('dermat') && combinedText.includes('skin')) return 95;
  if (lowerSpecialty.includes('cardio') && combinedText.includes('heart')) return 95;
  if (lowerSpecialty.includes('pediatric') && combinedText.includes('child')) return 95;
  if (lowerSpecialty.includes('ortho') && combinedText.includes('bone')) return 95;
  return 30;
}

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const totalPatients = await User.count({ where: { role: 'patient' } });
    const totalDoctors = await User.count({ where: { role: 'doctor' } });
    const activeDoctors = await User.count({ where: { role: 'doctor', isAvailable: true } });
    const totalAppointments = await Appointment.count();
    const pendingAppointments = await Appointment.count({ where: { status: 'PENDING' } });
    const completedAppointments = await Appointment.count({ where: { status: 'COMPLETED' } });
    const cancelledAppointments = await Appointment.count({ where: { status: 'CANCELLED' } });
    const emergencyAppointments = await Appointment.count({ where: { emergency: true, status: { [Op.ne]: 'CANCELLED' } } });
    
    // Today's revenue
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayPayments = await Payment.findAll({
      where: { createdAt: { [Op.gte]: today }, status: 'success' }
    });
    const todayRevenue = todayPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    
    // Monthly revenue
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyPayments = await Payment.findAll({
      where: { createdAt: { [Op.gte]: monthStart }, status: 'success' }
    });
    const monthlyRevenue = monthlyPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    
    // Total earnings
    const allPayments = await Payment.findAll({ where: { status: 'success' } });
    const totalEarnings = allPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    
    // Completion rate
    const completionRate = totalAppointments > 0 
      ? Math.round((completedAppointments / totalAppointments) * 100) : 0;
    
    res.json({
      success: true,
      data: {
        totalPatients,
        totalDoctors,
        activeDoctors,
        totalAppointments,
        pendingAppointments,
        completedAppointments,
        cancelledAppointments,
        emergencyAppointments,
        todayRevenue,
        monthlyRevenue,
        totalEarnings,
        completionRate,
        occupancyRate: totalDoctors > 0 ? Math.round((activeDoctors / totalDoctors) * 100) : 0
      }
    });
  } catch (error) {
    console.error('Error getting dashboard stats:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all users
exports.getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    let whereClause = {};
    if (role) whereClause.role = role;
    
    const users = await User.findAll({
      where: whereClause,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']]
    });
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get nearby doctors with live location
exports.getNearbyDoctors = async (req, res) => {
  try {
    const { lat, lng, radius = 20, disease, symptoms } = req.query;
    
    if (!lat || !lng) {
      return res.json({ success: true, data: [] });
    }

    const doctors = await User.findAll({
      where: { role: 'doctor', isAvailable: true },
      attributes: ['id', 'name', 'specialization', 'phone', 'rating', 'latitude', 'longitude', 'totalEarnings']
    });

    const nearbyDoctors = doctors
      .filter(doc => doc.latitude && doc.longitude)
      .map(doc => {
        const distance = calculateDistance(parseFloat(lat), parseFloat(lng), doc.latitude, doc.longitude);
        const matchScore = getMatchScore(disease || '', symptoms || '', doc);
        
        return {
          ...doc.toJSON(),
          distance: Number(distance.toFixed(2)),
          matchScore,
          totalScore: Number(((matchScore * 0.6) + (Math.max(0, 100 - (distance / 50) * 100) * 0.4)).toFixed(2))
        };
      })
      .filter(doc => doc.distance <= parseFloat(radius))
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        return a.distance - b.distance;
      });

    res.json({ success: true, data: nearbyDoctors });
  } catch (error) {
    console.error('Error getting nearby doctors:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all appointments
exports.getAllAppointments = async (req, res) => {
  try {
    const { status } = req.query;
    let whereClause = {};
    if (status) whereClause.status = status;

    const appointments = await Appointment.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      include: [
        { model: User, as: 'doctor', attributes: ['id', 'name', 'specialization', 'phone'] },
        { model: User, as: 'patient', attributes: ['id', 'name', 'phone', 'email'] }
      ]
    });

    res.json({ success: true, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get pending appointments
exports.getPendingAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.findAll({
      where: { status: 'PENDING' },
      order: [['emergency', 'DESC'], ['createdAt', 'ASC']],
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'phone', 'email', 'latitude', 'longitude'] }
      ]
    });

    res.json({ success: true, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Update user role
exports.updateUserRole = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;
    
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    await user.update({ role });
    res.json({ success: true, message: 'User role updated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Create doctor
exports.createDoctor = async (req, res) => {
  try {
    const { name, email, password, phone, specialization, latitude, longitude, isAvailable } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Email already in use' });
    }

    const doctor = await User.create({
      name,
      email,
      password,
      role: 'doctor',
      phone: phone || null,
      specialization: specialization || 'General Physician',
      isAvailable: isAvailable !== false,
      latitude: latitude || null,
      longitude: longitude || null,
      rating: 4.5,
      totalEarnings: 0
    });

    const doctorData = doctor.toJSON();
    delete doctorData.password;

    res.status(201).json({ success: true, message: 'Doctor created successfully', data: doctorData });
  } catch (error) {
    console.error('Error creating doctor:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get revenue report
exports.getRevenueReport = async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    
    let startDate = new Date();
    if (period === 'week') {
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === 'month') {
      startDate.setMonth(startDate.getMonth() - 1);
    } else if (period === 'year') {
      startDate.setFullYear(startDate.getFullYear() - 1);
    }
    startDate.setHours(0, 0, 0, 0);
    
    const payments = await Payment.findAll({
      where: { createdAt: { [Op.gte]: startDate }, status: 'success' },
      include: [
        { model: Appointment, attributes: ['patientName', 'doctorId', 'disease'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    const totalRevenue = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    
    res.json({
      success: true,
      data: {
        period,
        totalRevenue,
        transactionCount: payments.length,
        payments
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};