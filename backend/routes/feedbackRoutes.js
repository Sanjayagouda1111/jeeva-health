const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');
const { protect } = require('../middleware/authMiddleware');

// Get feedback for specific doctor (public)
router.get('/doctor/:doctorId', feedbackController.getDoctorFeedback);

// Protected routes
router.use(protect);

// Get my feedback
router.get('/my-feedback', feedbackController.getMyFeedback);

// Admin: Get all feedback
router.get('/all', feedbackController.getAllFeedback);

module.exports = router;