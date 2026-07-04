const db = require('../config/db');

const User = {
    // Fonction pour créer un utilisateur dans la base
    create: async (userData) => {
        const { nom, prenom, email, mot_de_passe } = userData;
        const sql = `
            INSERT INTO utilisateur (nom, prenom, email, mot_de_passe) 
            VALUES (?, ?, ?, ?)
        `;
        // pool.query renvoie un tableau, le premier élément contient le résultat de l'insertion
        const [result] = await db.pool.query(sql, [nom, prenom, email, mot_de_passe]);
        return result;
    },

    // Fonction pour vérifier si un email existe déjà
    findByEmail: async (email) => {
        const sql = 'SELECT * FROM utilisateur WHERE email = ?';
        const [rows] = await db.pool.query(sql, [email]);
        return rows[0]; // Renvoie l'utilisateur s'il existe, sinon undefined
    }
};

module.exports = User;