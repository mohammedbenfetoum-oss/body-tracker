 const express = require('express');
const router = express.Router();
const { addMouvement } = require('../controllers/workoutcontroller');

router.post('/mouvement', addMouvement);

module.exports = router;