const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

let database = null;

// Initialize Firebase Admin SDK
const initializeFirebase = () => {
  try {
    // Try to load service account from file
    const serviceAccountPath = path.join(__dirname, 'serviceAccountKey.json');
    
    if (fs.existsSync(serviceAccountPath)) {
      const serviceAccount = require(serviceAccountPath);
      
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        databaseURL: process.env.FIREBASE_DATABASE_URL || serviceAccount.databaseURL
      });
      
      console.log('✅ Firebase initialized with service account');
    } else {
      // Fallback: Use environment variables for configuration
      const config = {
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
        }),
        databaseURL: process.env.FIREBASE_DATABASE_URL
      };
      
      admin.initializeApp(config);
      console.log('✅ Firebase initialized with environment variables');
    }
    
    database = admin.database();
    console.log('📍 Firebase Realtime Database connected');
    
    return database;
  } catch (error) {
    console.error('❌ Firebase initialization error:', error.message);
    console.log('💡 Make sure to set up Firebase configuration (see FIREBASE_SETUP.md)');
    process.exit(1);
  }
};

// Get database reference
const getDatabase = () => {
  if (!database) {
    throw new Error('Firebase not initialized. Call initializeFirebase() first.');
  }
  return database;
};

// Helper function to generate unique ID
const generateId = (prefix = 'id') => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Helper function to get all data from a reference
const getAll = async (ref) => {
  const snapshot = await ref.once('value');
  const data = snapshot.val();
  
  if (!data) return [];
  
  // Convert object to array with ids
  return Object.keys(data).map(key => ({
    id: key,
    ...data[key]
  }));
};

// Helper function to get single item
const getOne = async (ref, id) => {
  const snapshot = await ref.child(id).once('value');
  const data = snapshot.val();
  
  if (!data) return null;
  
  return {
    id,
    ...data
  };
};

module.exports = {
  initializeFirebase,
  getDatabase,
  generateId,
  getAll,
  getOne,
  admin
};

