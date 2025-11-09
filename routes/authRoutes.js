const express = require('express');
const router = express.Router();
const { getDatabase, generateId } = require('../config/firebase');

// Generate simple session token
function generateToken() {
  return 'token_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Simple admin login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Default credentials if .env not set
    const adminUsername = process.env.ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

    if (username === adminUsername && password === adminPassword) {
      // Generate simple session token
      const token = generateToken();
      
      // Store session in Firebase
      const db = getDatabase();
      const sessionId = generateId('session');
      
      await db.ref(`sessions/${sessionId}`).set({
        token,
        username,
        role: 'admin',
        createdAt: Date.now()
      });

      return res.json({
        success: true,
        token,
        message: 'Login successful'
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid credentials'
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

// Verify token endpoint
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];

    if (!token) {
      return res.status(403).json({ valid: false, message: 'No token provided' });
    }

    const db = getDatabase();
    const sessionsRef = db.ref('sessions');
    const snapshot = await sessionsRef.orderByChild('token').equalTo(token).once('value');
    
    if (snapshot.exists()) {
      const sessions = snapshot.val();
      const sessionKey = Object.keys(sessions)[0];
      const session = sessions[sessionKey];
      
      return res.json({ 
        valid: true, 
        user: { 
          username: session.username, 
          role: session.role 
        } 
      });
    } else {
      return res.status(401).json({ valid: false, message: 'Invalid token' });
    }
  } catch (error) {
    console.error('Verify error:', error);
    return res.status(500).json({ valid: false, message: 'Server error' });
  }
});

// Logout endpoint
router.post('/logout', async (req, res) => {
  try {
    const token = req.headers['authorization']?.split(' ')[1];
    
    if (token) {
      const db = getDatabase();
      const sessionsRef = db.ref('sessions');
      const snapshot = await sessionsRef.orderByChild('token').equalTo(token).once('value');
      
      if (snapshot.exists()) {
        const sessions = snapshot.val();
        const sessionKey = Object.keys(sessions)[0];
        await db.ref(`sessions/${sessionKey}`).remove();
      }
    }
    
    return res.json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
