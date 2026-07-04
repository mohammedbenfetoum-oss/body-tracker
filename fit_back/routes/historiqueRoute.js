 const express = require('express');
const router = express.Router();

// ATTENTION : Vérifie bien que l'importation pointe exactement vers ton fichier complet
const { getHistoriquePhysique, saveHistoriquePhysique } = require('../controllers/historiqueController');

// 1. Route GET pour récupérer l'historique
// URL : http://localhost:5000/api/historique/user/:id_utilisateur
router.get('/user/:id_utilisateur', getHistoriquePhysique);

// 2. Route POST pour enregistrer un check-in
// URL : http://localhost:5000/api/historique/save
router.post('/save', saveHistoriquePhysique);

module.exports = router;