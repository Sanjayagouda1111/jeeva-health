const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// All admin routes require authentication and admin role
router.use(protect, adminOnly);

// Dashboard stats
router.get('/stats', adminController.getDashboardStats);

// Get all users (with filters)
router.get('/users', adminController.getAllUsers);

// Get nearby doctors with live location
router.get('/nearby-doctors', adminController.getNearbyDoctors);

// Get all appointments with details
// Get all appointments with details (optional ?status=...)
router.get('/appointments', adminController.getAllAppointments);

// Get pending appointments
router.get('/appointments/pending', adminController.getPendingAppointments);

// Update user role
router.patch('/users/:userId/role', adminController.updateUserRole);

// Create doctor
router.post('/doctors', adminController.createDoctor);

// Get revenue report
router.get('/revenue', adminController.getRevenueReport);

// Recent activity (keep your existing route)
router.get('/recent-activity', async (req, res) => {
  try {
    const { Appointment, User } = require('../models');
    const recentAppointments = await Appointment.findAll({
      limit: 10,
      order: [['createdAt', 'DESC']],
      include: [
        { model: User, as: 'patient', attributes: ['name'] },
        { model: User, as: 'doctor', attributes: ['name'] }
      ]
    });
    res.json({ success: true, data: recentAppointments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


module.exports = router;