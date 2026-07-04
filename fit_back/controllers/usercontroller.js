 const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db'); // On récupère notre pool de connexion pour parler à MySQL

// ==========================================
// 1. INSCRIPTION (REGISTER) AVEC BCRYPT
// ==========================================
const register = async (req, res) => {
    try {
        const { nom, prenom, email, mot_de_passe } = req.body;

        // 1. Vérification basique des champs
        if (!nom || !prenom || !email || !mot_de_passe) {
            return res.status(400).json({ message: "Veuillez remplir tous les champs." });
        }

        // 2. Vérifier si l'utilisateur existe déjà
        const [userExists] = await pool.query('SELECT * FROM utilisateur WHERE email = ?', [email]);
        if (userExists.length > 0) {
            return res.status(400).json({ message: "Cet email est déjà utilisé." });
        }

        // 3. Hachage du mot de passe (on le transforme en chaîne illisible)
        const saltRounds = 10;
        const mot_de_passe_hache = await bcrypt.hash(mot_de_passe, saltRounds);

        // 4. Création de l'utilisateur avec le mot de passe haché
        const sql = `INSERT INTO utilisateur (nom, prenom, email, mot_de_passe) VALUES (?, ?, ?, ?)`;
        await pool.query(sql, [nom, prenom, email, mot_de_passe_hache]);

        res.status(201).json({ message: "Utilisateur enregistré avec succès ! 🎉" });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Erreur lors de l'inscription.", error: error.message });
    }
};

// ==========================================
// 2. CONNEXION (LOGIN) AVEC BCRYPT + JWT
// ==========================================
const login = async (req, res) => {
    try {
        const { email, mot_de_passe } = req.body;

        // 1. Vérification des champs fournis
        if (!email || !mot_de_passe) {
            return res.status(400).json({ 
                message: "Veuillez fournir un email et un mot de passe." 
            });
        }

        // 2. Chercher l'utilisateur dans la base de données
        const [rows] = await pool.query(
            'SELECT * FROM utilisateur WHERE email = ? AND est_actif = 1', 
            [email]
        );

        // Si aucun utilisateur n'est trouvé avec cet email
        if (rows.length === 0) {
            return res.status(401).json({ 
                message: "Identifiants incorrects (email introuvable)." 
            });
        }

        const user = rows[0];

        // 3. Vérification du mot de passe (on compare la saisie avec le hachage de la BDD)
        const match = await bcrypt.compare(mot_de_passe, user.mot_de_passe);

        if (!match) {
            return res.status(401).json({ 
                message: "Identifiants incorrects (mot de passe invalide)." 
            });
        }

        // 4. Génération du jeton de sécurité JWT (valable 24 heures)
        const token = jwt.sign(
            { id: user.id_utilisateur },
            process.env.JWT_SECRET || 'MaCleUltraSecreteDeSecours',
            { expiresIn: '24h' }
        );

        // 5. Succès de la connexion (on renvoie le token créé)
        res.status(200).json({
            message: "Connexion réussie ! 🔓",
            token: token,
            user: {
                id: user.id_utilisateur,
                nom: user.nom,
                prenom: user.prenom,
                email: user.email
            }
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de la connexion.", 
            error: error.message 
        });
    }
};

// On exporte proprement les DEUX fonctions pour qu'elles soient visibles par userRoute.js
module.exports = { register, login };