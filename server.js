const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Connect to Firebase
const connectDB = require('./config/database');

// Import routes
const authRoutes = require('./routes/authRoutes');
const teamRoutes = require('./routes/teamRoutes');
const matchRoutes = require('./routes/matchRoutes');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;

// Connect to database
connectDB();

// Middleware
// CORS configuration - allows frontend to connect from different domain
const corsOptions = {
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true,
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/matches', matchRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Cricket Scoreboard API is running', database: 'Firebase Realtime Database' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

const server = app.listen(PORT, () => {
  console.log(`🏏 Cricket Scoreboard API running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔥 Database: Firebase Realtime Database`);
});

// Handle listen errors (EADDRINUSE etc.) with a friendly message
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`\n✖ Port ${PORT} is already in use.`);
    console.error('  - Another process is already listening on this port.');
    console.error('  - To free the port (Windows PowerShell):');
    console.error(`      netstat -ano | findstr ":${PORT}"`);
    console.error('      taskkill /PID <PID_FROM_PREVIOUS_CMD> /F');
    console.error('  - Or start the server on a different port, e.g. set PORT=5001');
    process.exit(1);
  }

  // Unknown error, rethrow so it's visible
  console.error('Server error:', err);
  process.exit(1);
});
