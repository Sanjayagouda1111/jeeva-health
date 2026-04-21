const express = require('express');
const router = express.Router();
const { Appointment, User, Notification } = require('../models');
const { Op } = require('sequelize');
const auth = require('../middleware/auth');

// ==================== HELPER FUNCTIONS ====================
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

// ==================== CREATE APPOINTMENT (Patient) ====================
router.post('/', auth, async (req, res) => {
  try {
    console.log('📝 Creating appointment for user:', req.user.id);
    
    const {
      patientName, patientAge, patientPhone, disease, symptoms,
      patientAddress, preferredDate, preferredTime, emergency,
      additionalNotes, patientLatitude, patientLongitude
    } = req.body;
    
    // Get patient location from request or user record
    let finalLat = patientLatitude;
    let finalLng = patientLongitude;
    
    if (!finalLat || !finalLng) {
      const patient = await User.findByPk(req.user.id);
      if (patient) {
        finalLat = patient.latitude;
        finalLng = patient.longitude;
      }
    }
    
    const appointment = await Appointment.create({
      patientId: req.user.id,
      patientName: patientName || req.user.name,
      patientAge: patientAge || 23,
      patientPhone: patientPhone || req.user.phone || '7659870987',
      disease: disease || 'skin allergy',
      symptoms: symptoms || 'Skin burning sensation',
      patientAddress: patientAddress || 'rajarajeshwari nagar',
      preferredDate: preferredDate ? new Date(preferredDate) : new Date(),
      preferredTime: preferredTime || '15:10',
      emergency: emergency === true || emergency === 'true',
      additionalNotes: additionalNotes || 'visit asap',
      status: 'PENDING',
      amount: 500,
      paymentDone: false,
      patientLatitude: finalLat,
      patientLongitude: finalLng,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    
    console.log(`✅ Appointment created ID: ${appointment.id}, Emergency: ${appointment.emergency}`);
    
    const io = req.app.get('io');
    
    // Notify all admins
    const admins = await User.findAll({ where: { role: 'admin' } });
    for (const admin of admins) {
      await Notification.create({
        userId: admin.id,
        title: appointment.emergency ? '🚨 EMERGENCY APPOINTMENT' : '📋 New Appointment',
        message: `${appointment.patientName} - ${appointment.disease}${appointment.emergency ? ' (EMERGENCY)' : ''}`,
        type: 'appointment',
        read: false,
        metadata: JSON.stringify({ appointmentId: appointment.id })
      });
    }
    
    // Notify via WebSocket
    if (io) {
      io.emit('NEW_APPOINTMENT', {
        type: 'NEW_APPOINTMENT',
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        disease: appointment.disease,
        emergency: appointment.emergency,
        location: { lat: finalLat, lng: finalLng }
      });
      
      // Emergency notification with sound
      if (appointment.emergency) {
        io.emit('EMERGENCY_ALERT', {
          type: 'EMERGENCY_ALERT',
          appointmentId: appointment.id,
          patientName: appointment.patientName,
          disease: appointment.disease,
          symptoms: appointment.symptoms,
          address: appointment.patientAddress,
          phone: appointment.patientPhone,
          location: { lat: finalLat, lng: finalLng }
        });
      }
    }
    
    res.status(201).json({
      success: true,
      message: appointment.emergency ? '🚨 Emergency request sent! Admin will assign a doctor ASAP.' : 'Appointment request sent successfully',
      data: appointment
    });
    
  } catch (error) {
    console.error('❌ Create appointment error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== GET APPOINTMENTS ====================
router.get('/', auth, async (req, res) => {
  try {
    const { doctorId, patientId, status } = req.query;
    let whereClause = {};
    
    if (req.user.role === 'patient') whereClause.patientId = req.user.id;
    if (req.user.role === 'doctor') whereClause.doctorId = req.user.id;
    if (doctorId) whereClause.doctorId = parseInt(doctorId);
    if (patientId) whereClause.patientId = parseInt(patientId);
    if (status) whereClause.status = status;
    
    const appointments = await Appointment.findAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      include: [
        { model: User, as: 'doctor', attributes: ['id', 'name', 'specialization', 'phone', 'rating', 'latitude', 'longitude'] },
        { model: User, as: 'patient', attributes: ['id', 'name', 'phone', 'email', 'latitude', 'longitude'] }
      ]
    });
    
    res.json({ success: true, data: appointments });
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== ASSIGN DOCTOR (Admin) ====================
router.patch('/assign-doctor', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    
    const { bookingId, doctorId } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    const doctor = await User.findByPk(doctorId);
    if (!doctor || doctor.role !== 'doctor') {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }
    
    // Calculate distance
    let distance = null;
    if (appointment.patientLatitude && appointment.patientLongitude && doctor.latitude && doctor.longitude) {
      distance = calculateDistance(
        appointment.patientLatitude, appointment.patientLongitude,
        doctor.latitude, doctor.longitude
      );
    }
    
    await appointment.update({
      doctorId: doctorId,
      doctorLatitude: doctor.latitude,
      doctorLongitude: doctor.longitude,
      status: 'ASSIGNED',
      updatedAt: new Date()
    });
    
    // Notify doctor
    await Notification.create({
      userId: doctorId,
      title: '📋 New Patient Assigned',
      message: `${appointment.patientName} (${appointment.disease}) - ${distance ? distance.toFixed(1) : '?'} km away`,
      type: 'assignment',
      metadata: JSON.stringify({ appointmentId: bookingId, distance })
    });
    
    // Notify patient
    await Notification.create({
      userId: appointment.patientId,
      title: '👨‍⚕️ Doctor Assigned',
      message: `Dr. ${doctor.name} (${doctor.specialization}) has been assigned to you`,
      type: 'assignment',
      metadata: JSON.stringify({ appointmentId: bookingId })
    });
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${doctorId}`).emit('NEW_ASSIGNMENT', {
        type: 'NEW_ASSIGNMENT',
        patientName: appointment.patientName,
        disease: appointment.disease,
        distance: distance,
        appointmentId: bookingId
      });
      
      io.to(`user-${appointment.patientId}`).emit('DOCTOR_ASSIGNED', {
        type: 'DOCTOR_ASSIGNED',
        doctorName: doctor.name,
        specialization: doctor.specialization,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Doctor assigned successfully' });
  } catch (error) {
    console.error('Error assigning doctor:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== PROPOSE TIME SLOT (Doctor) ====================
router.patch('/:bookingId/propose-slot', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ success: false, message: 'Doctor access required' });
    }
    
    const { bookingId } = req.params;
    const { proposedSlot } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.doctorId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    await appointment.update({
      proposedSlot: new Date(proposedSlot),
      status: 'SLOT_PROPOSED',
      updatedAt: new Date()
    });
    
    // Notify patient
    await Notification.create({
      userId: appointment.patientId,
      title: '📅 Time Slot Proposed',
      message: `Dr. ${req.user.name} proposed: ${new Date(proposedSlot).toLocaleString()}`,
      type: 'slot',
      metadata: JSON.stringify({ appointmentId: bookingId, proposedSlot })
    });
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${appointment.patientId}`).emit('SLOT_PROPOSED', {
        type: 'SLOT_PROPOSED',
        doctorName: req.user.name,
        proposedSlot: proposedSlot,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Time slot proposed successfully' });
  } catch (error) {
    console.error('Error proposing slot:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== ACCEPT SLOT (Patient) ====================
router.patch('/:bookingId/accept-slot', auth, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ success: false, message: 'Patient access required' });
    }
    
    const { bookingId } = req.params;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    if (appointment.status !== 'SLOT_PROPOSED') {
      return res.status(400).json({ success: false, message: 'No slot proposal to accept' });
    }
    
    await appointment.update({
      status: 'AWAITING_PAYMENT',
      updatedAt: new Date()
    });
    
    if (appointment.doctorId) {
      await Notification.create({
        userId: appointment.doctorId,
        title: '✅ Slot Accepted',
        message: `${req.user.name} accepted your proposed time slot`,
        type: 'slot',
        metadata: JSON.stringify({ appointmentId: bookingId })
      });
    }
    
    const io = req.app.get('io');
    if (io && appointment.doctorId) {
      io.to(`user-${appointment.doctorId}`).emit('SLOT_ACCEPTED', {
        type: 'SLOT_ACCEPTED',
        patientName: req.user.name,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Slot accepted. Please complete payment.' });
  } catch (error) {
    console.error('Error accepting slot:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== PROCESS PAYMENT ====================
router.post('/:bookingId/process-payment', auth, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ success: false, message: 'Patient access required' });
    }
    
    const { bookingId } = req.params;
    const { amount, paymentMethod } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    if (appointment.status !== 'AWAITING_PAYMENT') {
      return res.status(400).json({ success: false, message: 'Payment not required' });
    }
    
    await appointment.update({
      paymentDone: true,
      status: 'CONFIRMED',
      updatedAt: new Date()
    });
    
    // Update doctor earnings
    if (appointment.doctorId) {
      const doctor = await User.findByPk(appointment.doctorId);
      if (doctor) {
        const currentEarnings = parseFloat(doctor.totalEarnings) || 0;
        await doctor.update({ totalEarnings: currentEarnings + parseFloat(appointment.amount) });
      }
      
      await Notification.create({
        userId: appointment.doctorId,
        title: '💰 Payment Received',
        message: `Payment of ₹${appointment.amount} received from ${req.user.name}`,
        type: 'payment',
        metadata: JSON.stringify({ appointmentId: bookingId, amount: appointment.amount })
      });
    }
    
    const io = req.app.get('io');
    if (io && appointment.doctorId) {
      io.to(`user-${appointment.doctorId}`).emit('PAYMENT_CONFIRMED', {
        type: 'PAYMENT_CONFIRMED',
        patientName: req.user.name,
        amount: appointment.amount,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Payment successful! Appointment confirmed.' });
  } catch (error) {
    console.error('Error processing payment:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== START VISIT (Doctor) ====================
router.patch('/:bookingId/start-visit', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ success: false, message: 'Doctor access required' });
    }
    
    const { bookingId } = req.params;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.doctorId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    if (appointment.status !== 'CONFIRMED') {
      return res.status(400).json({ success: false, message: 'Appointment not confirmed yet' });
    }
    
    await appointment.update({
      status: 'ONGOING',
      updatedAt: new Date(),
      visitStartTime: new Date()
    });
    
    await Notification.create({
      userId: appointment.patientId,
      title: '🚗 Doctor On The Way',
      message: `Dr. ${req.user.name} is on the way to your location`,
      type: 'tracking',
      metadata: JSON.stringify({ appointmentId: bookingId })
    });
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${appointment.patientId}`).emit('DOCTOR_ON_WAY', {
        type: 'DOCTOR_ON_WAY',
        doctorName: req.user.name,
        doctorId: req.user.id,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Visit started! Sharing live location.' });
  } catch (error) {
    console.error('Error starting visit:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== UPDATE DOCTOR LOCATION (Live Tracking) ====================
router.patch('/doctors/location', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ success: false, message: 'Doctor access required' });
    }
    
    const { latitude, longitude, appointmentId } = req.body;
    
    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Location required' });
    }
    
    // Update doctor's location
    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: req.user.id } }
    );
    
    // Update appointment with doctor's current location
    if (appointmentId) {
      await Appointment.update(
        { doctorLatitude: latitude, doctorLongitude: longitude },
        { where: { id: appointmentId, doctorId: req.user.id } }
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
            doctorId: req.user.id,
            appointmentId,
            timestamp: new Date()
          });
        }
      }
    }
    
    res.json({ success: true, message: 'Location updated' });
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== COMPLETE VISIT (Doctor) ====================
router.patch('/:bookingId/complete-visit', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ success: false, message: 'Doctor access required' });
    }
    
    const { bookingId } = req.params;
    const { prescription, diagnosis, notes, advice, followUpDate } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.doctorId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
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
      title: '🏥 Visit Completed',
      message: `Dr. ${req.user.name} has completed your visit. Please share your feedback.`,
      type: 'feedback',
      metadata: JSON.stringify({ appointmentId: bookingId })
    });
    
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${appointment.patientId}`).emit('VISIT_COMPLETED', {
        type: 'VISIT_COMPLETED',
        doctorName: req.user.name,
        appointmentId: bookingId
      });
    }
    
    res.json({ success: true, message: 'Visit completed! Prescription saved.' });
  } catch (error) {
    console.error('Error completing visit:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== SUBMIT FEEDBACK (Patient) ====================
router.patch('/:bookingId/feedback', auth, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ success: false, message: 'Patient access required' });
    }
    
    const { bookingId } = req.params;
    const { feedback, rating } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    await appointment.update({
      feedback: feedback,
      rating: rating || 5,
      feedbackGiven: true,
      updatedAt: new Date()
    });
    
    // Update doctor's average rating
    if (appointment.doctorId) {
      const doctorAppointments = await Appointment.findAll({
        where: { doctorId: appointment.doctorId, rating: { [Op.ne]: null } }
      });
      const avgRating = doctorAppointments.reduce((sum, a) => sum + a.rating, 0) / doctorAppointments.length;
      await User.update({ rating: parseFloat(avgRating.toFixed(1)) }, { where: { id: appointment.doctorId } });
    }
    
    res.json({ success: true, message: 'Thank you for your feedback!' });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// ==================== CANCEL APPOINTMENT ====================
router.patch('/:bookingId/cancel', auth, async (req, res) => {
  try {
    const { bookingId } = req.params;
    const { reason, cancelledBy } = req.body;
    
    const appointment = await Appointment.findByPk(bookingId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    // Check permission
    if (req.user.role === 'patient' && appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    if (req.user.role === 'doctor' && appointment.doctorId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Not your appointment' });
    }
    
    await appointment.update({
      status: 'CANCELLED',
      cancelReason: reason || 'Cancelled by user',
      cancelledBy: cancelledBy || req.user.role,
      updatedAt: new Date()
    });
    
    // Notify the other party
    const otherPartyId = req.user.role === 'patient' ? appointment.doctorId : appointment.patientId;
    if (otherPartyId) {
      await Notification.create({
        userId: otherPartyId,
        title: '❌ Appointment Cancelled',
        message: `Appointment cancelled. Reason: ${reason || 'No reason provided'}`,
        type: 'cancellation',
        metadata: JSON.stringify({ appointmentId: bookingId })
      });
    }
    
    res.json({ success: true, message: 'Appointment cancelled' });
  } catch (error) {
    console.error('Error cancelling appointment:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;