 const { pool } = require('../config/db');

/**
 * 1. [GET] Récupérer l'historique complet d'un utilisateur 
 * avec la moyenne des calories sur les 7 jours précédant chaque check-in.
 * URL : http://localhost:5000/api/historique/user/:id_utilisateur
 */
const getHistoriquePhysique = async (req, res) => {
    try {
        const { id_utilisateur } = req.params;

        if (!id_utilisateur) {
            return res.status(400).json({ message: "L'identifiant de l'utilisateur est obligatoire." });
        }

        // Requête SQL avancée : Récupère l'historique physique + calcule la moyenne des repas des 7 derniers jours
        const sql = `
            SELECT 
                h.id_historique,
                DATE_FORMAT(h.date_entree, '%Y-%m-%d') AS date_check,
                h.poids,
                h.body_fat_estime,
                h.photo_face,
                h.photo_dos,
                h.notes_ia,
                (
                    SELECT IFNULL(AVG(r.total_calories), 0)
                    FROM suivi_quotidien s
                    JOIN repas r ON s.id_suivi = r.id_suivi
                    WHERE s.id_utilisateur = h.id_utilisateur
                      AND s.date_jour BETWEEN DATE_SUB(h.date_entree, INTERVAL 7 DAY) AND h.date_entree
                ) AS moyenne_calories_7_jours
            FROM historique_physique h
            WHERE h.id_utilisateur = ?
            ORDER BY h.date_entree DESC;
        `;

        const [rows] = await pool.query(sql, [id_utilisateur]);

        // Convertir la moyenne en nombre entier propre pour le frontend
        const donneesFormatees = rows.map(row => ({
            ...row,
            moyenne_calories_7_jours: Math.round(parseFloat(row.moyenne_calories_7_jours))
        }));

        res.status(200).json({
            message: "Historique physique et tendances hebdomadaires récupérés ! 📈💪",
            donnees: donneesFormatees
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de la récupération de l'historique physique.", 
            error: error.message 
        });
    }
};

/**
 * 2. [POST] Enregistrer ou mettre à jour une entrée dans l'historique physique
 * URL : http://localhost:5000/api/historique/save
 */
const saveHistoriquePhysique = async (req, res) => {
    try {
        const { id_utilisateur, date_entree, poids, body_fat_estime, notes_ia } = req.body;

        // Validation des données obligatoires pour le suivi
        if (!id_utilisateur || !date_entree || !poids) {
            return res.status(400).json({ message: "L'ID utilisateur, la date et le poids sont obligatoires." });
        }

        // Requête avec ON DUPLICATE KEY UPDATE pour éviter les doublons à la même date
        const sql = `
            INSERT INTO historique_physique (id_utilisateur, date_entree, poids, body_fat_estime, notes_ia)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                poids = VALUES(poids),
                body_fat_estime = VALUES(body_fat_estime),
                notes_ia = VALUES(notes_ia);
        `;

        await pool.query(sql, [
            id_utilisateur, 
            date_entree, 
            poids, 
            body_fat_estime || null, 
            notes_ia || null
        ]);

        res.status(201).json({
            message: "Nouveau check-in physique enregistré avec succès ! 📐🏋️‍♂️",
            donnees: { 
                id_utilisateur, 
                date_entree, 
                poids: parseFloat(poids), 
                body_fat_estime: body_fat_estime ? parseFloat(body_fat_estime) : null 
            }
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de l'enregistrement de l'historique physique.", 
            error: error.message 
        });
    }
};

// Exportation des deux fonctions pour le fichier des routes
module.exports = { 
    getHistoriquePhysique, 
    saveHistoriquePhysique 
};