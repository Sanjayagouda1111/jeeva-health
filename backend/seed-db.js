const bcrypt = require('bcryptjs');
const { sequelize, User } = require('./models');

async function seedDatabase() {
  try {
    // Sync database
    await sequelize.sync({ force: true });
    console.log('Database synced');
    
    // Hash passwords
    const adminPassword = await bcrypt.hash('admin123', 10);
    const doctorPassword = await bcrypt.hash('doc123', 10);
    const patientPassword = await bcrypt.hash('rav123', 10);
    
    console.log('Password hashes created');
    
    // Create admin
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@care.com',
      password: adminPassword,
      role: 'admin',
      phone: '9999999999',
      isAvailable: true
    });
    console.log('✅ Admin created:', admin.email);
    
    // Create doctor
    const doctor = await User.create({
      name: 'Dr. Meera Sharma',
      email: 'dr.meera@care.com',
      password: doctorPassword,
      role: 'doctor',
      specialization: 'Cardiologist',
      phone: '9876543210',
      isAvailable: true,
      latitude: 28.6139,
      longitude: 77.2090
    });
    console.log('✅ Doctor created:', doctor.email);
    
    // Create second doctor
    const doctor2 = await User.create({
      name: 'Dr. Rajesh Kumar',
      email: 'dr.rajesh@care.com',
      password: doctorPassword,
      role: 'doctor',
      specialization: 'General Physician',
      phone: '9876543211',
      isAvailable: true,
      latitude: 28.6145,
      longitude: 77.2100
    });
    console.log('✅ Doctor created:', doctor2.email);
    
    // Create patient
    const patient = await User.create({
      name: 'Rav Kumar',
      email: 'rav@patient.com',
      password: patientPassword,
      role: 'patient',
      phone: '8888888888',
      isAvailable: true,
      latitude: 28.6120,
      longitude: 77.2080
    });
    console.log('✅ Patient created:', patient.email);
    
    // Verify passwords
    console.log('\n=== Verifying Passwords ===');
    const testAdmin = await User.findOne({ where: { email: 'admin@care.com' } });
    const isAdminValid = await bcrypt.compare('admin123', testAdmin.password);
    console.log('Admin password valid:', isAdminValid);
    
    const testDoctor = await User.findOne({ where: { email: 'dr.meera@care.com' } });
    const isDoctorValid = await bcrypt.compare('doc123', testDoctor.password);
    console.log('Doctor password valid:', isDoctorValid);
    
    const testPatient = await User.findOne({ where: { email: 'rav@patient.com' } });
    const isPatientValid = await bcrypt.compare('rav123', testPatient.password);
    console.log('Patient password valid:', isPatientValid);
    
    console.log('\n✅ Database seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
}

seedDatabase();