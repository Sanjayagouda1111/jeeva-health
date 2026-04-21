const { User, Appointment } = require('../models');

const setupSocket = (io) => {
  io.on('connection', (socket) => {
    console.log('🔌 New client connected:', socket.id);

    // Register user to their room
    socket.on('register-user', (userId) => {
      socket.join(`user-${userId}`);
      console.log(`✅ User ${userId} joined their room`);
      socket.emit('registered', { userId, status: 'success' });
    });

    // Register admin for notifications
    socket.on('register-admin', (adminId) => {
      socket.join(`admin-${adminId}`);
      console.log(`✅ Admin ${adminId} joined admin room`);
      socket.emit('admin-registered', { adminId, status: 'success' });
    });

    // Register doctor
    socket.on('register-doctor', (doctorId) => {
      socket.join(`doctor-${doctorId}`);
      console.log(`✅ Doctor ${doctorId} joined doctor room`);
      socket.emit('doctor-registered', { doctorId, status: 'success' });
    });

    // Register patient
    socket.on('register-patient', (patientId) => {
      socket.join(`patient-${patientId}`);
      console.log(`✅ Patient ${patientId} joined patient room`);
      socket.emit('patient-registered', { patientId, status: 'success' });
    });

    // Update doctor's live location
    socket.on('update-doctor-location', async (data) => {
      try {
        const { doctorId, latitude, longitude, appointmentId } = data;
        
        // Update doctor's location in database
        await User.update(
          { latitude, longitude, lastLocationUpdate: new Date() },
          { where: { id: doctorId, role: 'doctor' } }
        );
        
        // If doctor is on an active appointment, update appointment tracking
        if (appointmentId) {
          await Appointment.update(
            { 
              doctorLatitude: latitude, 
              doctorLongitude: longitude,
              lastLocationUpdate: new Date()
            },
            { where: { id: appointmentId, doctorId: doctorId } }
          );
          
          // Get patient ID for this appointment
          const appointment = await Appointment.findByPk(appointmentId, {
            attributes: ['patientId', 'status']
          });
          
          if (appointment && appointment.status === 'ONGOING') {
            // Send real-time location to patient
            io.to(`user-${appointment.patientId}`).emit('doctor-location-update', {
              type: 'doctor-location-update',
              appointmentId,
              latitude,
              longitude,
              doctorId,
              timestamp: new Date()
            });
            
            console.log(`📍 Location update for doctor ${doctorId} sent to patient ${appointment.patientId}`);
          }
        }
        
        socket.emit('location-updated', { success: true });
      } catch (error) {
        console.error('Error updating location:', error);
        socket.emit('location-error', { message: error.message });
      }
    });

    // Doctor starts live tracking for an appointment
    socket.on('start-live-tracking', async (data) => {
      try {
        const { appointmentId, doctorId } = data;
        
        const appointment = await Appointment.findByPk(appointmentId, {
          include: [
            { model: User, as: 'patient', attributes: ['id', 'name', 'phone'] },
            { model: User, as: 'doctor', attributes: ['id', 'name', 'phone'] }
          ]
        });
        
        if (!appointment) {
          socket.emit('tracking-error', { message: 'Appointment not found' });
          return;
        }
        
        // Notify patient that doctor is sharing location
        io.to(`user-${appointment.patientId}`).emit('live-tracking-started', {
          type: 'live-tracking-started',
          appointmentId,
          doctorName: appointment.doctor.name,
          doctorPhone: appointment.doctor.phone
        });
        
        socket.emit('tracking-started', { success: true });
      } catch (error) {
        console.error('Error starting tracking:', error);
        socket.emit('tracking-error', { message: error.message });
      }
    });

    // Doctor marks arrival at patient location
    socket.on('doctor-arrived', async (data) => {
      try {
        const { appointmentId, doctorId } = data;
        
        // Mark arrival (keep status ONGOING)
        await Appointment.update({ status: 'ONGOING' }, { where: { id: appointmentId, doctorId: doctorId } });
        
        const appointment = await Appointment.findByPk(appointmentId);
        
        io.to(`user-${appointment.patientId}`).emit('doctor-arrived', {
          type: 'doctor-arrived',
          appointmentId,
          message: 'Doctor has arrived at your location'
        });
        
        socket.emit('arrival-confirmed', { success: true });
      } catch (error) {
        console.error('Error marking arrival:', error);
        socket.emit('arrival-error', { message: error.message });
      }
    });

    // Get nearby doctors for patient
    socket.on('get-nearby-doctors', async (data) => {
      try {
        const { patientId, latitude, longitude, radius = 10 } = data;
        
        const doctors = await User.findAll({
          where: { 
            role: 'doctor', 
            isAvailable: true 
          },
          attributes: ['id', 'name', 'specialization', 'rating', 'phone', 'latitude', 'longitude']
        });
        
        // Calculate distances
        const nearbyDoctors = doctors.map(doctor => {
          let distance = null;
          if (doctor.latitude && doctor.longitude && latitude && longitude) {
            distance = calculateDistance(latitude, longitude, doctor.latitude, doctor.longitude);
          }
          return {
            ...doctor.toJSON(),
            distance: distance ? distance.toFixed(2) : null,
            isNearby: distance ? distance <= radius : false
          };
        }).filter(doctor => doctor.isNearby);
        
        socket.emit('nearby-doctors', { doctors: nearbyDoctors });
      } catch (error) {
        console.error('Error getting nearby doctors:', error);
        socket.emit('nearby-doctors-error', { message: error.message });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log('🔌 Client disconnected:', socket.id);
    });
  });
};

// Helper function to calculate distance between two coordinates (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

module.exports = { setupSocket };