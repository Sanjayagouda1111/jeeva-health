const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const { protect, patientOnly, doctorOnly } = require('../middleware/authMiddleware');

// All patient routes require authentication
router.use(protect);

// Patient: Update location
router.patch('/location', patientOnly, patientController.updateLocation);

// Patient: Get profile
router.get('/profile', patientOnly, patientController.getProfile);

// Doctor: Get patient location (for active appointments)
router.get('/:patientId/location', doctorOnly, patientController.getPatientLocation);

module.exports = router;