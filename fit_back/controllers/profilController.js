const { pool } = require('../config/db');

// Créer ou mettre à jour le profil fitness avec calcul automatique des calories cibles
const saveProfilFitness = async (req, res) => {
    try {
        const { id_utilisateur, poids_initial, taille, age, seances_semaine, but } = req.body;

        if (!id_utilisateur || !poids_initial || !taille || !age || !but) {
            return res.status(400).json({ message: "Veuillez remplir tous les champs obligatoires." });
        }

        // 1. Calcul du Métabolisme de Base (Formule de Mifflin-St Jeor pour hommes)
        // MB = (10 × poids en kg) + (6.25 × taille en cm) - (5 × âge en années) + 5
        const mb = (10 * parseFloat(poids_initial)) + (6.25 * parseInt(taille)) - (5 * parseInt(age)) + 5;

        // 2. Évaluation du niveau d'activité physique (Multiplicateur de maintenance)
        let multiplicateur = 1.2; // Sédentaire de base
        if (seances_semaine >= 1 && seances_semaine <= 3) multiplicateur = 1.375; // Activité légère
        else if (seances_semaine >= 4 && seances_semaine <= 5) multiplicateur = 1.55;  // Activité modérée (Ton cas 🔥)
        else if (seances_semaine >= 6) multiplicateur = 1.725;                         // Activité intense

        const maintenance = mb * multiplicateur;

        // 3. Ajustement automatique selon le BUT choisi par l'utilisateur
        let caloriesCibles = maintenance;
        if (but === 'seche') {
            caloriesCibles = maintenance - 500; // Déficit calorique pour brûler le gras
        } else if (but === 'bulk') {
            caloriesCibles = maintenance + 350; // Surplus calorique propre pour le muscle
        } else if (but === 'stabilisation') {
            caloriesCibles = maintenance;       // Maintenance
        }

        // On arrondit proprement pour avoir un entier en calories
        const caloriesFinales = Math.round(caloriesCibles);

        // 4. Requête SQL d'insertion (avec ON DUPLICATE KEY UPDATE si le profil existe déjà)
        const sql = `
            INSERT INTO profil_fitness (id_utilisateur, poids_initial, taille, age, seances_semaine, but, calories_cibles)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE 
                poids_initial = VALUES(poids_initial),
                taille = VALUES(taille),
                age = VALUES(age),
                seances_semaine = VALUES(seances_semaine),
                but = VALUES(but),
                calories_cibles = VALUES(calories_cibles);
        `;

        await pool.query(sql, [id_utilisateur, poids_initial, taille, age, seances_semaine || 3, but, caloriesFinales]);

        res.status(201).json({
            message: "Profil fitness enregistré et synchronisé ! 🎯💪",
            donnees: {
                id_utilisateur,
                but_choisi: but,
                metabolisme_de_base_estime: Math.round(mb),
                maintenance_estimee: Math.round(maintenance),
                calories_cibles_calculees: caloriesFinales
            }
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de la sauvegarde du profil fitness.", 
            error: error.message 
        });
    }
};

const getProfilFitness = async (req, res) => {
    try {
        const { id_utilisateur } = req.params;

        if (!id_utilisateur) {
            return res.status(400).json({ message: "L'identifiant de l'utilisateur est obligatoire." });
        }

        const sql = `
            SELECT *
            FROM profil_fitness
            WHERE id_utilisateur = ?
            LIMIT 1;
        `;

        const [rows] = await pool.query(sql, [id_utilisateur]);

        if (rows.length === 0) {
            return res.status(404).json({ message: "Profil introuvable pour cet utilisateur." });
        }

        res.status(200).json(rows[0]);
    } catch (error) {
        res.status(500).json({
            message: "Erreur lors de la récupération du profil fitness.",
            error: error.message
        });
    }
};

module.exports = { saveProfilFitness, getProfilFitness };