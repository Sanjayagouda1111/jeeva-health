const { Appointment, User } = require('../models');
const { Op } = require('sequelize');

// Get feedback for a specific doctor
exports.getDoctorFeedback = async (req, res) => {
  try {
    const { doctorId } = req.params;
    
    const feedbacks = await Appointment.findAll({
      where: { doctorId, rating: { [Op.not]: null }, status: 'COMPLETED' },
      attributes: ['rating', 'feedback', 'createdAt'],
      include: [
        { model: User, as: 'patient', attributes: ['name'] }
      ],
      order: [['createdAt', 'DESC']],
      limit: 20
    });
    
    const averageRating = feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length || 0;
    
    res.json({
      success: true,
      data: {
        averageRating: averageRating.toFixed(1),
        totalFeedbacks: feedbacks.length,
        feedbacks
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get patient's own feedback
exports.getMyFeedback = async (req, res) => {
  try {
    const patientId = req.user.id;
    
    const feedbacks = await Appointment.findAll({
      where: { patientId, rating: { [Op.not]: null }, status: 'COMPLETED' },
      attributes: ['rating', 'feedback', 'createdAt'],
      include: [
        { model: User, as: 'doctor', attributes: ['name', 'specialization'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json({ success: true, data: feedbacks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get all feedback (admin only)
exports.getAllFeedback = async (req, res) => {
  try {
    const feedbacks = await Appointment.findAll({
      where: { rating: { [Op.not]: null } },
      attributes: ['rating', 'feedback', 'createdAt'],
      include: [
        { model: User, as: 'patient', attributes: ['name', 'email'] },
        { model: User, as: 'doctor', attributes: ['name', 'specialization'] }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json({ success: true, data: feedbacks });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};