const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

// Create Razorpay order
router.post('/create-order', paymentController.createOrder);

// Verify payment
router.post('/verify', paymentController.verifyPayment);

// Get my payments
router.get('/my-payments', paymentController.getMyPayments);

// Get payment by appointment
router.get('/booking/:appointmentId', paymentController.getPaymentByAppointment);

module.exports = router;