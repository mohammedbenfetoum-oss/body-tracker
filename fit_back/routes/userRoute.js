 
 const express = require('express');
const router = express.Router();

// On récupère les DEUX fonctions de notre contrôleur sécurisé
const { register, login } = require('../controllers/usercontroller'); 

// 1. Route pour l'inscription : POST http://localhost:5000/api/users/register
router.post('/register', register);

// 2. Route pour la connexion : POST http://localhost:5000/api/users/login
router.post('/login', login);

module.exports = router;