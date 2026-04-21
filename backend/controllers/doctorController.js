const { User, Appointment, Notification } = require('../models');
const { Op } = require('sequelize');

// Get doctor dashboard stats
exports.getDoctorStats = async (req, res) => {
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
};

// Get doctor's appointments
exports.getDoctorAppointments = async (req, res) => {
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
};

// Update live location
exports.updateLocation = async (req, res) => {
  try {
    const { latitude, longitude, appointmentId } = req.body;
    const doctorId = req.user.id;
    
    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Location required' });
    }
    
    // Update doctor's location
    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: doctorId } }
    );
    
    // Update appointment with doctor's current location
    if (appointmentId) {
      await Appointment.update(
        { doctorLatitude: latitude, doctorLongitude: longitude, lastLocationUpdate: new Date() },
        { where: { id: appointmentId, doctorId, status: 'ONGOING' } }
      );
      
      // Get patient ID for this appointment
      const appointment = await Appointment.findByPk(appointmentId);
      if (appointment && appointment.patientId && appointment.status === 'ONGOING') {
        const io = req.app.get('io');
        if (io) {
          io.to(`user-${appointment.patientId}`).emit('DOCTOR_LOCATION_UPDATE', {
            type: 'DOCTOR_LOCATION_UPDATE',
            latitude,
            longitude,
            doctorId,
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
};

// Update availability
exports.updateAvailability = async (req, res) => {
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
};

// Accept appointment
exports.acceptAppointment = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const appointment = await Appointment.findByPk(bookingId);
    
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (appointment.doctorId !== req.user.id) return res.status(403).json({ success: false, message: 'Not your appointment' });
    
    await appointment.update({ status: 'CONFIRMED', updatedAt: new Date() });
    
    await Notification.create({
      userId: appointment.patientId,
      title: 'Appointment Confirmed',
      message: `Dr. ${req.user.name} confirmed your appointment`,
      type: 'status'
    });
    
    const io = req.app.get('io');
    if (io) io.to(`user-${appointment.patientId}`).emit('APPOINTMENT_CONFIRMED', { appointmentId: appointment.id });
    
    res.json({ success: true, message: 'Appointment confirmed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Start visit
exports.startVisit = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const appointment = await Appointment.findByPk(bookingId);
    
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (appointment.doctorId !== req.user.id) return res.status(403).json({ success: false, message: 'Not your appointment' });
    
    await appointment.update({ status: 'ONGOING', updatedAt: new Date(), visitStartTime: new Date() });
    
    await Notification.create({
      userId: appointment.patientId,
      title: 'Doctor On The Way',
      message: `Dr. ${req.user.name} started the visit`,
      type: 'tracking'
    });
    
    const io = req.app.get('io');
    if (io) io.to(`user-${appointment.patientId}`).emit('DOCTOR_ON_WAY', { appointmentId: appointment.id, doctorName: req.user.name });
    
    res.json({ success: true, message: 'Visit started' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Complete visit
exports.completeVisit = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { prescription, notes, diagnosis, advice, followUpDate } = req.body;
    const appointment = await Appointment.findByPk(bookingId);
    
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });
    if (appointment.doctorId !== req.user.id) return res.status(403).json({ success: false, message: 'Not your appointment' });
    
    await appointment.update({
      status: 'COMPLETED',
      prescription: prescription ? JSON.stringify(prescription) : null,
      doctorNotes: notes || null,
      diagnosis: diagnosis || null,
      advice: advice || null,
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      updatedAt: new Date(),
      visitEndTime: new Date()
    });
    
    await Notification.create({
      userId: appointment.patientId,
      title: 'Visit Completed',
      message: `Dr. ${req.user.name} completed your visit`,
      type: 'feedback'
    });
    
    const io = req.app.get('io');
    if (io) io.to(`user-${appointment.patientId}`).emit('VISIT_COMPLETED', { appointmentId: appointment.id });
    
    res.json({ success: true, message: 'Visit completed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all doctors (public)
exports.getAllDoctors = async (req, res) => {
  try {
    const doctors = await User.findAll({
      where: { role: 'doctor' },
      attributes: ['id', 'name', 'specialization', 'rating', 'isAvailable', 'phone']
    });
    res.json({ success: true, data: doctors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get doctor by ID
exports.getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;
    const doctor = await User.findByPk(id, {
      where: { role: 'doctor' },
      attributes: { exclude: ['password'] }
    });
    
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    
    const feedbacks = await Appointment.findAll({
      where: { doctorId: id, rating: { [Op.not]: null } },
      attributes: ['rating', 'feedback', 'createdAt'],
      limit: 10,
      order: [['createdAt', 'DESC']]
    });
    
    res.json({ success: true, data: { ...doctor.toJSON(), feedbacks } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};