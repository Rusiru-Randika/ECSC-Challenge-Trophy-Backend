const { initializeFirebase, getDatabase } = require('./firebase');

// Initialize Firebase and seed dummy data if needed
const connectDB = async () => {
  try {
    // Initialize Firebase
    const db = initializeFirebase();
    
    // Check if we need to seed dummy data
    const teamsRef = db.ref('teams');
    const snapshot = await teamsRef.once('value');
    
    if (!snapshot.exists()) {
      console.log('📦 No data found - seeding dummy data...');
      await seedDummyData(db);
      console.log('✅ Dummy data seeded successfully');
    } else {
      console.log('✅ Database already has data');
    }
    
    return db;
  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    throw error;
  }
};

// Seed dummy data for testing
const seedDummyData = async (db) => {
  const now = Date.now();
  
  // Dummy teams data (8 teams for tournament)
  const teams = {
    'team_1': {
      name: 'Mumbai Indians',
      shortName: 'MI',
      logo: 'https://upload.wikimedia.org/wikipedia/en/c/cd/Mumbai_Indians_Logo.svg',
      createdAt: now
    },
    'team_2': {
      name: 'Chennai Super Kings',
      shortName: 'CSK',
      logo: 'https://upload.wikimedia.org/wikipedia/en/2/2b/Chennai_Super_Kings_Logo.svg',
      createdAt: now
    },
    'team_3': {
      name: 'Royal Challengers Bangalore',
      shortName: 'RCB',
      logo: 'https://upload.wikimedia.org/wikipedia/en/2/2a/Royal_Challengers_Bangalore_2020.svg',
      createdAt: now
    },
    'team_4': {
      name: 'Kolkata Knight Riders',
      shortName: 'KKR',
      logo: 'https://upload.wikimedia.org/wikipedia/en/4/4c/Kolkata_Knight_Riders_Logo.svg',
      createdAt: now
    },
    'team_5': {
      name: 'Delhi Capitals',
      shortName: 'DC',
      logo: 'https://upload.wikimedia.org/wikipedia/en/f/f5/Delhi_Capitals_Logo.svg',
      createdAt: now
    },
    'team_6': {
      name: 'Punjab Kings',
      shortName: 'PBKS',
      logo: 'https://upload.wikimedia.org/wikipedia/en/6/6c/Punjab_Kings_Logo.svg',
      createdAt: now
    },
    'team_7': {
      name: 'Rajasthan Royals',
      shortName: 'RR',
      logo: 'https://upload.wikimedia.org/wikipedia/en/6/60/Rajasthan_Royals_Logo.svg',
      createdAt: now
    },
    'team_8': {
      name: 'Sunrisers Hyderabad',
      shortName: 'SRH',
      logo: 'https://upload.wikimedia.org/wikipedia/en/8/81/Sunrisers_Hyderabad.svg',
      createdAt: now
    }
  };
  
  // Save teams to Firebase
  await db.ref('teams').set(teams);
  
  console.log('✅ Seeded 8 teams');
  console.log('Teams:', Object.keys(teams).map(key => teams[key].name).join(', '));
};

module.exports = connectDB;
