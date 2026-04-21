const { User, Appointment } = require('../models');
const { Op } = require('sequelize');

// Update patient location
exports.updateLocation = async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    const patientId = req.user.id;

    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Location required' });
    }

    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: patientId } }
    );

    res.json({ success: true, message: 'Location updated successfully' });
  } catch (error) {
    console.error('Error updating patient location:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get patient location (for doctors)
exports.getPatientLocation = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Check if doctor has access to this patient's location
    const appointment = await Appointment.findOne({
      where: {
        patientId: parseInt(patientId),
        doctorId: req.user.id,
        status: { [Op.in]: ['ONGOING', 'CONFIRMED', 'ASSIGNED'] }
      }
    });

    if (!appointment) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const patient = await User.findByPk(patientId, {
      attributes: ['id', 'name', 'latitude', 'longitude', 'lastLocationUpdate']
    });

    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    res.json({
      success: true,
      location: {
        latitude: patient.latitude,
        longitude: patient.longitude,
        lastUpdate: patient.lastLocationUpdate
      }
    });
  } catch (error) {
    console.error('Error getting patient location:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get patient profile
exports.getProfile = async (req, res) => {
  try {
    const patient = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] }
    });

    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    res.json({ success: true, data: patient });
  } catch (error) {
    console.error('Error getting patient profile:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};