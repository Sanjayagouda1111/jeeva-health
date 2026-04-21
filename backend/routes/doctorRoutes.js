const express = require('express');
const router = express.Router();
const { protect, doctorOnly } = require('../middleware/authMiddleware');
const { Appointment, User } = require('../models');
const { Op } = require('sequelize');

// ==================== HELPER FUNCTION ====================
function calculateDistance(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// ==================== GET AVAILABLE REQUESTS (UBER-LIKE) ====================
router.get('/available-requests', protect, doctorOnly, async (req, res) => {
  try {
    const pendingRequests = await Appointment.findAll({
      where: { status: 'PENDING' },
      order: [['emergency', 'DESC'], ['createdAt', 'ASC']],
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'phone', 'latitude', 'longitude'] }
      ]
    });
    
    const requestsWithDistance = pendingRequests.map(request => {
      let distance = null;
      if (req.user.latitude && req.user.longitude && request.patientLatitude && request.patientLongitude) {
        distance = calculateDistance(
          req.user.latitude, req.user.longitude,
          request.patientLatitude, request.patientLongitude
        );
      }
      return {
        ...request.toJSON(),
        distance: distance ? Number(distance.toFixed(1)) : null
      };
    });
    
    const nearbyRequests = requestsWithDistance
      .filter(req => req.distance === null || req.distance <= 20)
      .sort((a, b) => {
        if (a.emergency && !b.emergency) return -1;
        if (!a.emergency && b.emergency) return 1;
        if (a.distance !== null && b.distance !== null) return a.distance - b.distance;
        return 0;
      });
    
    res.json({ success: true, data: nearbyRequests });
  } catch (error) {
    console.error('Error fetching available requests:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== GET DOCTOR STATS ====================
router.get('/stats', protect, doctorOnly, async (req, res) => {
  try {
    const doctorId = req.user.id;

    const assignedPatients = await Appointment.count({ where: { doctorId, status: 'ASSIGNED' } });
    const confirmedAppointments = await Appointment.count({ where: { doctorId, status: 'CONFIRMED' } });
    const ongoing = await Appointment.count({ where: { doctorId, status: 'ONGOING' } });
    const completedVisits = await Appointment.count({ where: { doctorId, status: 'COMPLETED' } });
    const pendingFeedback = await Appointment.count({ where: { doctorId, status: 'COMPLETED', feedback: null } });

    res.json({
      success: true,
      data: {
        assignedPatients,
        confirmedAppointments,
        ongoing,
        completedVisits,
        pendingFeedback,
        totalEarnings: req.user.totalEarnings || 0,
        rating: req.user.rating || 4.5
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== GET DOCTOR APPOINTMENTS ====================
router.get('/appointments', protect, doctorOnly, async (req, res) => {
  try {
    const doctorId = req.user.id;
    const { status } = req.query;

    const where = { doctorId };
    if (status) where.status = status;

    const appointments = await Appointment.findAll({
      where,
      include: [
        { model: User, as: 'patient', attributes: ['id', 'name', 'email', 'phone', 'latitude', 'longitude'] }
      ],
      order: [['createdAt', 'DESC']]
    });

    res.json({ success: true, data: appointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== UPDATE LIVE LOCATION ====================
router.patch('/location', protect, doctorOnly, async (req, res) => {
  try {
    const { latitude, longitude, appointmentId } = req.body;
    
    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Location required' });
    }
    
    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: req.user.id } }
    );
    
    if (appointmentId) {
      await Appointment.update(
        { doctorLatitude: latitude, doctorLongitude: longitude, lastLocationUpdate: new Date() },
        { where: { id: appointmentId, doctorId: req.user.id, status: 'ONGOING' } }
      );
      
      const appointment = await Appointment.findByPk(appointmentId);
      if (appointment && appointment.patientId && appointment.status === 'ONGOING') {
        const io = req.app.get('io');
        if (io) {
          io.to(`user-${appointment.patientId}`).emit('DOCTOR_LOCATION_UPDATE', {
            type: 'DOCTOR_LOCATION_UPDATE',
            latitude, longitude,
            doctorId: req.user.id,
            doctorName: req.user.name,
            appointmentId,
            timestamp: new Date()
          });
        }
      }
    }
    
    res.json({ success: true, message: 'Location updated successfully' });
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== UPDATE AVAILABILITY ====================
router.patch('/availability', protect, doctorOnly, async (req, res) => {
  try {
    const { isAvailable } = req.body;
    const doctorId = req.user.id;
    
    await User.update({ isAvailable }, { where: { id: doctorId } });
    
    const io = req.app.get('io');
    if (io) {
      io.emit('DOCTOR_AVAILABILITY_CHANGED', { doctorId, isAvailable });
    }
    
    res.json({ success: true, message: `Availability updated to ${isAvailable}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== GET ALL DOCTORS (PUBLIC) ====================
router.get('/all', async (req, res) => {
  try {
    const doctors = await User.findAll({
      where: { role: 'doctor' },
      attributes: ['id', 'name', 'specialization', 'rating', 'isAvailable', 'phone', 'latitude', 'longitude']
    });
    res.json({ success: true, data: doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== GET DOCTOR BY ID ====================
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const doctor = await User.findByPk(id, {
      where: { role: 'doctor' },
      attributes: { exclude: ['password'] }
    });
    
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }
    
    const feedbacks = await Appointment.findAll({
      where: { doctorId: id, rating: { [Op.ne]: null } },
      attributes: ['rating', 'feedback', 'createdAt'],
      limit: 10,
      order: [['createdAt', 'DESC']]
    });
    
    res.json({ success: true, data: { ...doctor.toJSON(), feedbacks } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;