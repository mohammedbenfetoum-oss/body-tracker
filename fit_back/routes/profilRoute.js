 const express = require('express');
const router = express.Router();

// Vérifie bien qu'il n'y a pas de "e" à profilController !
const { saveProfilFitness, getProfilFitness } = require('../controllers/profilController');

// La route POST pour sauvegarder
router.post('/save', saveProfilFitness);

// La route GET pour récupérer le profil par user ID
router.get('/:id_utilisateur', getProfilFitness);

module.exports = router;