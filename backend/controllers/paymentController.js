const { Payment, Appointment, User, Notification } = require('../models');

// Create order
exports.createOrder = async (req, res) => {
  try {
    const { appointmentId, amount } = req.body;
    
    const appointment = await Appointment.findByPk(appointmentId);
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }
    
    if (appointment.patientId !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }
    
    const mockOrderId = `ORDER_${Date.now()}_${appointmentId}`;
    
    const payment = await Payment.create({
      appointmentId,
      razorpayOrderId: mockOrderId,
      amount: amount || appointment.amount,
      currency: 'INR',
      status: 'created'
    });
    
    res.json({
      success: true,
      orderId: mockOrderId,
      amount: amount || appointment.amount,
      keyId: 'mock_key_id'
    });
  } catch (error) {
    console.error('Payment creation error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Verify payment
exports.verifyPayment = async (req, res) => {
  try {
    const { orderId, paymentId, appointmentId } = req.body;
    
    const payment = await Payment.findOne({ where: { razorpayOrderId: orderId } });
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    
    await payment.update({
      razorpayPaymentId: paymentId,
      status: 'success',
      transactionId: paymentId
    });
    
    const appointment = await Appointment.findByPk(appointmentId);
    if (appointment) {
      await appointment.update({ 
        paymentDone: true, 
        status: 'CONFIRMED',
        updatedAt: new Date()
      });
      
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
          type: 'payment'
        });
      }
      
      const io = req.app.get('io');
      if (io && appointment.doctorId) {
        io.to(`user-${appointment.doctorId}`).emit('PAYMENT_CONFIRMED', {
          type: 'PAYMENT_CONFIRMED',
          patientName: req.user.name,
          amount: appointment.amount,
          appointmentId
        });
      }
    }
    
    res.json({ success: true, message: 'Payment verified successfully' });
  } catch (error) {
    console.error('Payment verification error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get my payments
exports.getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.findAll({
      where: { status: 'success' },
      include: [
        { 
          model: Appointment, 
          where: { patientId: req.user.id },
          attributes: ['patientName', 'disease', 'status']
        }
      ],
      order: [['createdAt', 'DESC']]
    });
    
    res.json({ success: true, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get payment by appointment
exports.getPaymentByAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    
    const payment = await Payment.findOne({
      where: { appointmentId },
      include: [{ model: Appointment, attributes: ['patientName', 'disease', 'amount'] }]
    });
    
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }
    
    res.json({ success: true, data: payment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};