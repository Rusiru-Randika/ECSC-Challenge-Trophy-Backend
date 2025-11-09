// Firebase-based session storage
const { getDatabase } = require('../config/firebase');

const verifyToken = async (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(403).json({ error: 'No token provided' });
  }

  try {
    // Check if session exists in Firebase
    const db = getDatabase();
    const sessionsRef = db.ref('sessions');
    const snapshot = await sessionsRef.orderByChild('token').equalTo(token).once('value');
    
    if (snapshot.exists()) {
      const sessions = snapshot.val();
      const sessionKey = Object.keys(sessions)[0];
      const session = sessions[sessionKey];
      
      req.user = {
        username: session.username,
        role: session.role
      };
      next();
    } else {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(500).json({ error: 'Error verifying token' });
  }
};

module.exports = verifyToken;
