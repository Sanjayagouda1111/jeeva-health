const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

const { sequelize, User, Appointment, Payment, Notification } = require('./models');
const { setupSocket } = require('./socket/socketHandler');

// Routes
const authRoutes = require('./routes/authRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const patientRoutes = require('./routes/patientRoutes');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5000;

// ================= SOCKET =================
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    credentials: true
  }
});

app.set('io', io);
setupSocket(io);

// ================= MIDDLEWARE =================
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// ================= LOCATION APIs =================

// Update patient location
app.patch('/api/patients/location', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, message: 'No token' });

    const decoded = jwt.verify(token, 'secret123');
    const { latitude, longitude } = req.body;

    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: decoded.id, role: 'patient' } }
    );

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Update doctor location
app.patch('/api/doctors/location', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ success: false });

    const decoded = jwt.verify(token, 'secret123');
    const { latitude, longitude, appointmentId } = req.body;

    await User.update(
      { latitude, longitude, lastLocationUpdate: new Date() },
      { where: { id: decoded.id, role: 'doctor' } }
    );

    if (appointmentId) {
      await Appointment.update(
        { doctorLatitude: latitude, doctorLongitude: longitude },
        { where: { id: appointmentId } }
      );
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Distance calculation
app.post('/api/tracking/distance', (req, res) => {
  const { originLat, originLng, destLat, destLng } = req.body;

  function calc(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) *
      Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) ** 2;

    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  const distance = calc(originLat, originLng, destLat, destLng);

  res.json({
    success: true,
    distance: distance.toFixed(1),
    duration: `${Math.ceil(distance * 5)} min`
  });
});

// ================= ROUTES =================
app.use('/api/auth', authRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);

// ================= ROOT =================
app.get('/', (req, res) => {
  res.json({ message: 'API running 🚀' });
});

// ================= ERROR =================
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: err.message });
});

// ================= START SERVER =================
async function startServer() {
  try {
    // SAFE DB SYNC (update fields without dropping tables)
    // For SQLite, clear any stale backup tables left by a failed ALTER sync.
    if (sequelize.getDialect() === 'sqlite') {
      const [backupTables] = await sequelize.query(
        "SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%_backup'"
      );
      for (const table of backupTables) {
        await sequelize.query(`DROP TABLE IF EXISTS \`${table.name}\``);
      }
    }

    // Disable foreign key checks temporarily for SQLite alter operations.
    try {
      await sequelize.query('PRAGMA foreign_keys = OFF');
      await sequelize.sync({ alter: true });
    } finally {
      await sequelize.query('PRAGMA foreign_keys = ON');
    }
    console.log('✅ Database synced and schema updated');

    // Default users
    await User.findOrCreate({
      where: { email: 'admin@care.com' },
      defaults: {
        name: 'Admin',
        password: 'admin123',
        role: 'admin'
      }
    });

    await User.findOrCreate({
      where: { email: 'rav@patient.com' },
      defaults: {
        name: 'Rav',
        password: 'rav123',
        role: 'patient'
      }
    });

    // Close server if already listening
    if (server.listening) {
      server.close(() => {
        startListening(PORT);
      });
    } else {
      startListening(PORT);
    }

  } catch (err) {
    console.error(err);
  }
}

// ================= PORT HANDLER =================
function startListening(port) {
  const portNum = Number(port);
  server.listen(portNum)
    .on('listening', () => {
      console.log(`🚀 Server running on http://localhost:${portNum}`);
    })
    .on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`⚠️ Port ${portNum} busy, trying ${portNum + 1}`);
        server.close(() => {
          startListening(portNum + 1);
        });
      } else {
        console.error(err);
      }
    });
}

startServer();