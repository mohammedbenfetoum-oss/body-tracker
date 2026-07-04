 const express = require('express');
const router = express.Router();

// 1. Un SEUL import propre qui regroupe TOUTES nos fonctions du contrôleur
const { 
    addRepas, 
    getSuivis, 
    createSuivi, 
    addIngredient, 
    getBilanJournalier,
    searchAliments,
    addCustomAliment
} = require('../controllers/nutritionController');

// 2. Déclaration de toutes tes routes d'API
// Routes POST (Écriture)
router.post('/repas', addRepas);
router.post('/suivi', createSuivi);
router.post('/ingredient', addIngredient);

// Routes GET (Lecture)
router.get('/suivis', getSuivis);
router.get('/aliments/search', searchAliments);
router.get('/bilan/:id_suivi', getBilanJournalier); // <-- Ta nouvelle route bilan

// Route POST pour aliment personnalisé
router.post('/aliments/custom', addCustomAliment);

// 3. Export du routeur
module.exports = router;