const express = require('express');
const { getDatabase, generateId, getAll, getOne } = require('../config/firebase');
const verifyToken = require('../middleware/verifyToken');
const router = express.Router();

// Get all matches (public)
router.get('/', async (req, res) => {
  try {
    const { status } = req.query; // live, completed, upcoming
    
    const db = getDatabase();
    const matchesRef = db.ref('matches');
    const teamsRef = db.ref('teams');
    
    // Get all matches and teams
    const [matches, teams] = await Promise.all([
      getAll(matchesRef),
      getAll(teamsRef)
    ]);
    
    // Create teams map for quick lookup
    const teamsMap = {};
    teams.forEach(team => {
      teamsMap[team.id] = team;
    });

    // Filter by status if provided
    let filteredMatches = matches;
    if (status) {
      filteredMatches = matches.filter(match => match.status === status);
    }
    
    // Sort by date (newest first)
    filteredMatches.sort((a, b) => (b.date || 0) - (a.date || 0));

    // Format matches with team logos
    const formattedMatches = filteredMatches.map(match => ({
      ...match,
      team1Logo: teamsMap[match.team1Id]?.logo || '',
      team2Logo: teamsMap[match.team2Id]?.logo || ''
    }));

    res.json({ success: true, matches: formattedMatches });
  } catch (error) {
    console.error('Get matches error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single match (public)
router.get('/:id', async (req, res) => {
  try {
    const db = getDatabase();
    const matchesRef = db.ref('matches');
    const match = await getOne(matchesRef, req.params.id);
    
    if (!match) {
      return res.status(404).json({ success: false, error: 'Match not found' });
    }

    // Fetch teams to get logos
    const teamsRef = db.ref('teams');
    const [team1, team2] = await Promise.all([
      getOne(teamsRef, match.team1Id),
      getOne(teamsRef, match.team2Id)
    ]);

    const formattedMatch = {
      ...match,
      team1Logo: team1?.logo || '',
      team2Logo: team2?.logo || ''
    };

    res.json({ success: true, match: formattedMatch });
  } catch (error) {
    console.error('Get match error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create match (admin only)
router.post('/', verifyToken, async (req, res) => {
  try {
    const {
      team1Id,
      team2Id,
      team1Name,
      team2Name,
      date,
      matchType,
      totalBallsPerTeam,
      venue
    } = req.body;

    if (!team1Id || !team2Id || !team1Name || !team2Name) {
      return res.status(400).json({
        success: false,
        error: 'Team information is required'
      });
    }

    const db = getDatabase();
    const matchId = generateId('match');
    const ballsPerTeam = parseInt(totalBallsPerTeam) || 30;

    const matchData = {
      team1Id,
      team2Id,
      team1Name,
      team2Name,
      date: date || Date.now(),
      matchType: matchType || 'T20',
      totalBallsPerTeam: ballsPerTeam,
      venue: venue || '',
      status: 'upcoming',
      team1Score: { runs: 0, wickets: 0, balls: 0 },
      team2Score: { runs: 0, wickets: 0, balls: 0 },
      result: '',
      createdAt: Date.now()
    };

    await db.ref(`matches/${matchId}`).set(matchData);

    res.json({
      success: true,
      message: 'Match created successfully',
      matchId
    });
  } catch (error) {
    console.error('Create match error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update match (admin only) - including live score updates
router.put('/:id', verifyToken, async (req, res) => {
  try {
    const db = getDatabase();
    const matchRef = db.ref(`matches/${req.params.id}`);
    const snapshot = await matchRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ success: false, error: 'Match not found' });
    }

    const updates = { ...req.body };
    delete updates.id;
    updates.updatedAt = Date.now();

    // ENFORCE: Only one match can be live at a time
    if (updates.status === 'live') {
      console.log(`🔴 Setting match ${req.params.id} to LIVE - marking all other live matches as completed`);
      
      // Get all live matches
      const matchesRef = db.ref('matches');
      const allMatches = await getAll(matchesRef);
      
      // Update all other live matches to completed
      const updatePromises = allMatches
        .filter(match => match.id !== req.params.id && match.status === 'live')
        .map(match => 
          db.ref(`matches/${match.id}`).update({ 
            status: 'completed', 
            updatedAt: Date.now() 
          })
        );
      
      await Promise.all(updatePromises);
    }

    await matchRef.update(updates);

    res.json({ success: true, message: 'Match updated successfully' });
  } catch (error) {
    console.error('Update match error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update match score (admin only)
router.patch('/:id/score', verifyToken, async (req, res) => {
  try {
    const { team1Score, team2Score, status, result } = req.body;
    
    const db = getDatabase();
    const matchRef = db.ref(`matches/${req.params.id}`);
    const snapshot = await matchRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ success: false, error: 'Match not found' });
    }

    const match = snapshot.val();

    // Only allow score updates for live matches (unless changing status)
    if (match.status !== 'live' && !status && (team1Score || team2Score)) {
      return res.status(400).json({ 
        success: false, 
        error: `Cannot update scores for ${match.status} matches. Change status to "live" first to update scores.` 
      });
    }

    // ENFORCE: Only one match can be live at a time
    if (status === 'live') {
      console.log(`🔴 Setting match ${req.params.id} to LIVE - marking all other live matches as completed`);
      
      // Get all live matches
      const matchesRef = db.ref('matches');
      const allMatches = await getAll(matchesRef);
      
      // Update all other live matches to completed
      const updatePromises = allMatches
        .filter(m => m.id !== req.params.id && m.status === 'live')
        .map(m => 
          db.ref(`matches/${m.id}`).update({ 
            status: 'completed', 
            updatedAt: Date.now() 
          })
        );
      
      await Promise.all(updatePromises);
    }

    const updates = { updatedAt: Date.now() };
    
    if (team1Score) updates.team1Score = team1Score;
    if (team2Score) updates.team2Score = team2Score;
    if (status) updates.status = status;
    if (result !== undefined) updates.result = result;

    await matchRef.update(updates);

    res.json({ success: true, message: 'Score updated successfully' });
  } catch (error) {
    console.error('Update score error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete match (admin only)
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const db = getDatabase();
    const matchRef = db.ref(`matches/${req.params.id}`);
    const snapshot = await matchRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ success: false, error: 'Match not found' });
    }

    await matchRef.remove();

    res.json({ success: true, message: 'Match deleted successfully' });
  } catch (error) {
    console.error('Delete match error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
