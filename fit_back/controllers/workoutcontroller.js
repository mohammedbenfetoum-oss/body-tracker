const { pool } = require('../config/db');

// Ajouter une activité/mouvement à une journée de suivi
const addMouvement = async (req, res) => {
    try {
        const { id_suivi, id_utilisateur, nom, type_mouvement, duree_minutes, calories_estimees } = req.body;

        // Les champs obligatoires d'après ton DESCRIBE (id_suivi, id_utilisateur, nom)
        if (!id_suivi || !id_utilisateur || !nom) {
            return res.status(400).json({ 
                message: "L'id du suivi, l'id de l'utilisateur et le nom du mouvement sont obligatoires." 
            });
        }

        const sql = `
            INSERT INTO \`mouvement\` (id_suivi, id_utilisateur, nom, type_mouvement, duree_minutes, calories_estimees) 
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(sql, [
            id_suivi,
            id_utilisateur,
            nom,
            type_mouvement || null,
            duree_minutes || null,
            calories_estimees || null
        ]);

        res.status(201).json({
            message: "Activité/Mouvement enregistré avec succès ! 🏃‍♂️💪",
            id_mouvement: result.insertId
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de l'ajout du mouvement.", 
            error: error.message 
        });
    }
};

module.exports = { addMouvement };