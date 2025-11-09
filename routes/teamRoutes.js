const express = require('express');
const multer = require('multer');
const { getDatabase, generateId, getAll, getOne } = require('../config/firebase');
const verifyToken = require('../middleware/verifyToken');
const { uploadImage } = require('../utils/imageUpload');
const router = express.Router();

// Configure multer for memory storage (we'll upload to cloud)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept images only
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed!'), false);
    }
    cb(null, true);
  }
});

// Get all teams (public)
router.get('/', async (req, res) => {
  try {
    const db = getDatabase();
    const teamsRef = db.ref('teams');
    const teams = await getAll(teamsRef);
    
    // Sort by createdAt (newest first)
    teams.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    res.json({ success: true, teams });
  } catch (error) {
    console.error('Get teams error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single team (public)
router.get('/:id', async (req, res) => {
  try {
    const db = getDatabase();
    const teamsRef = db.ref('teams');
    const team = await getOne(teamsRef, req.params.id);
    
    if (!team) {
      return res.status(404).json({ success: false, error: 'Team not found' });
    }

    res.json({ success: true, team });
  } catch (error) {
    console.error('Get team error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create team (admin only)
router.post('/', verifyToken, upload.single('logo'), async (req, res) => {
  try {
    const { name, shortName } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'Team name is required' });
    }

    const db = getDatabase();
    const teamId = generateId('team');
    
    let logoUrl = '';
    
    // If image file is uploaded, upload it to cloud storage
    if (req.file) {
      try {
        console.log('Uploading team logo to image host...');
        const uploadResult = await uploadImage(req.file.buffer, `team-${teamId}-${Date.now()}`);
        logoUrl = uploadResult.url;
        console.log('Logo uploaded successfully:', logoUrl);
      } catch (uploadError) {
        console.error('Image upload error:', uploadError.message);
        // Continue without logo if upload fails
        logoUrl = '';
      }
    } else if (req.body.logo) {
      // If logo URL is provided directly
      logoUrl = req.body.logo;
    }
    
    const teamData = {
      name,
      logo: logoUrl,
      shortName: shortName || name.substring(0, 3).toUpperCase(),
      createdAt: Date.now()
    };

    await db.ref(`teams/${teamId}`).set(teamData);

    res.json({
      success: true,
      message: 'Team created successfully',
      teamId,
      team: teamData
    });
  } catch (error) {
    console.error('Create team error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update team (admin only)
router.put('/:id', verifyToken, upload.single('logo'), async (req, res) => {
  try {
    const { name, shortName } = req.body;
    
    const db = getDatabase();
    const teamRef = db.ref(`teams/${req.params.id}`);
    const snapshot = await teamRef.once('value');
    
    if (!snapshot.exists()) {
      return res.status(404).json({ success: false, error: 'Team not found' });
    }

    const updates = {};
    if (name) updates.name = name;
    if (shortName) updates.shortName = shortName;
    
    // Handle logo upload
    if (req.file) {
      try {
        console.log('Uploading updated team logo...');
        const uploadResult = await uploadImage(req.file.buffer, `team-${req.params.id}-${Date.now()}`);
        updates.logo = uploadResult.url;
        console.log('Logo uploaded successfully:', uploadResult.url);
      } catch (uploadError) {
        console.error('Image upload error:', uploadError.message);
        // Continue without updating logo if upload fails
      }
    } else if (req.body.logo !== undefined) {
      // If logo URL is provided directly or empty string to remove
      updates.logo = req.body.logo;
    }
    
    updates.updatedAt = Date.now();

    await teamRef.update(updates);

    res.json({ success: true, message: 'Team updated successfully', updates });
  } catch (error) {
    console.error('Update team error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete team (admin only)
router.delete('/:id', verifyToken, async (req, res) => {
  try {
    const db = getDatabase();
    const teamRef = db.ref(`teams/${req.params.id}`);
    const snapshot = await teamRef.once('value');

    if (!snapshot.exists()) {
      return res.status(404).json({ success: false, error: 'Team not found' });
    }

    await teamRef.remove();

    res.json({ success: true, message: 'Team deleted successfully' });
  } catch (error) {
    console.error('Delete team error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Upload image endpoint (admin only) - Returns URL
router.post('/upload-image', verifyToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No image file provided' });
    }

    console.log('Uploading image to cloud storage...');
    const imageName = req.body.name || `image-${Date.now()}`;
    const uploadResult = await uploadImage(req.file.buffer, imageName);

    res.json({
      success: true,
      message: 'Image uploaded successfully',
      url: uploadResult.url,
      displayUrl: uploadResult.displayUrl,
      thumb: uploadResult.thumb
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
