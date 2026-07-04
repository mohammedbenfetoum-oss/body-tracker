 
 const mysql = require('mysql2/promise');

// 1. Connexion au serveur sur le port 3308 et ciblage de la bonne BDD
const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3308,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: 'fitness_app',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// 2. Initialisation automatique de la base et des tables principales
async function initDatabase() {
    const connection = await pool.getConnection();

    try {
        await connection.query(`CREATE DATABASE IF NOT EXISTS fitness_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
        await connection.query(`USE fitness_app;`);

        const createUserTableSQL = `
            CREATE TABLE IF NOT EXISTS utilisateur (
                id_utilisateur   INT             NOT NULL AUTO_INCREMENT,
                nom              VARCHAR(80)     NOT NULL,
                prenom           VARCHAR(80)     NOT NULL,
                email            VARCHAR(180)    NOT NULL,
                mot_de_passe     VARCHAR(255)    NOT NULL,
                date_inscription DATETIME        NOT NULL DEFAULT NOW(),
                est_actif        TINYINT(1)      NOT NULL DEFAULT 1,
                CONSTRAINT pk_utilisateur PRIMARY KEY (id_utilisateur),
                CONSTRAINT uq_utilisateur_email UNIQUE (email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        const createSuiviTableSQL = `
            CREATE TABLE IF NOT EXISTS suivi_quotidien (
                id_suivi INT NOT NULL AUTO_INCREMENT,
                id_utilisateur INT NOT NULL,
                date_jour DATE NOT NULL,
                poids_du_jour DECIMAL(5,2) DEFAULT NULL,
                nombre_pas INT DEFAULT 0,
                calories_brulees INT DEFAULT 0,
                PRIMARY KEY (id_suivi),
                UNIQUE KEY uq_suivi_utilisateur_date (id_utilisateur, date_jour)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        const createRepasTableSQL = `
            CREATE TABLE IF NOT EXISTS repas (
                id_repas INT NOT NULL AUTO_INCREMENT,
                id_suivi INT NOT NULL,
                nom_repas VARCHAR(100) NOT NULL,
                heure TIME DEFAULT NULL,
                total_calories INT DEFAULT 0,
                est_favori TINYINT(1) DEFAULT 0,
                photo_url VARCHAR(255) DEFAULT NULL,
                PRIMARY KEY (id_repas),
                CONSTRAINT fk_repas_suivi FOREIGN KEY (id_suivi) REFERENCES suivi_quotidien(id_suivi) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        const createIngredientTableSQL = `
            CREATE TABLE IF NOT EXISTS ingredient (
                id_ingredient INT NOT NULL AUTO_INCREMENT,
                id_repas INT NOT NULL,
                nom VARCHAR(100) NOT NULL,
                grammage DECIMAL(8,2) NOT NULL,
                cal_pour_100g INT NOT NULL,
                proteines_100g DECIMAL(8,2) DEFAULT NULL,
                lipides_100g DECIMAL(8,2) DEFAULT NULL,
                glucides_100g DECIMAL(8,2) DEFAULT NULL,
                source VARCHAR(255) DEFAULT 'manuel',
                PRIMARY KEY (id_ingredient),
                CONSTRAINT fk_ingredient_repas FOREIGN KEY (id_repas) REFERENCES repas(id_repas) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        const createMouvementTableSQL = `
            CREATE TABLE IF NOT EXISTS mouvement (
                id_mouvement INT NOT NULL AUTO_INCREMENT,
                id_suivi INT NOT NULL,
                id_utilisateur INT NOT NULL,
                nom VARCHAR(150) NOT NULL,
                type_mouvement VARCHAR(100) DEFAULT NULL,
                duree_minutes INT DEFAULT NULL,
                calories_estimees INT DEFAULT NULL,
                date_mouvement DATETIME DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id_mouvement),
                CONSTRAINT fk_mouvement_suivi FOREIGN KEY (id_suivi) REFERENCES suivi_quotidien(id_suivi) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        const createAlimentsPersonnalisesTableSQL = `
            CREATE TABLE IF NOT EXISTS aliments_personnalises (
                id_aliment INT NOT NULL AUTO_INCREMENT,
                id_utilisateur INT DEFAULT NULL,
                nom VARCHAR(120) NOT NULL,
                calories_100g DECIMAL(8,2) NOT NULL,
                proteines_100g DECIMAL(8,2) DEFAULT 0,
                glucides_100g DECIMAL(8,2) DEFAULT 0,
                lipides_100g DECIMAL(8,2) DEFAULT 0,
                source VARCHAR(50) NOT NULL DEFAULT 'personnalise',
                date_creation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id_aliment),
                KEY idx_aliments_nom (nom),
                CONSTRAINT fk_aliments_utilisateur FOREIGN KEY (id_utilisateur) REFERENCES utilisateur(id_utilisateur) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

            const createProfilTableSQL = `
                CREATE TABLE IF NOT EXISTS profil_fitness (
                    id_utilisateur INT NOT NULL,
                    poids_initial DECIMAL(6,2) NOT NULL,
                    taille INT NOT NULL,
                    age INT NOT NULL,
                    seances_semaine INT DEFAULT 3,
                    but VARCHAR(50) NOT NULL,
                    calories_cibles INT NOT NULL,
                    PRIMARY KEY (id_utilisateur),
                    CONSTRAINT fk_profil_utilisateur FOREIGN KEY (id_utilisateur) REFERENCES utilisateur(id_utilisateur) ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
            `;

        await connection.query(createUserTableSQL);
        await connection.query(createSuiviTableSQL);
        await connection.query(createRepasTableSQL);
        await connection.query(createIngredientTableSQL);
        await connection.query(createMouvementTableSQL);
        await connection.query(createAlimentsPersonnalisesTableSQL);
        await connection.query(createProfilTableSQL);
        const createHistoriqueTableSQL = `
            CREATE TABLE IF NOT EXISTS historique_physique (
                id_historique INT NOT NULL AUTO_INCREMENT,
                id_utilisateur INT NOT NULL,
                date_entree DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                poids DECIMAL(6,2) DEFAULT NULL,
                body_fat_estime DECIMAL(5,2) DEFAULT NULL,
                photo_face VARCHAR(255) DEFAULT NULL,
                photo_dos VARCHAR(255) DEFAULT NULL,
                notes_ia TEXT DEFAULT NULL,
                PRIMARY KEY (id_historique),
                CONSTRAINT fk_historique_utilisateur FOREIGN KEY (id_utilisateur) REFERENCES utilisateur(id_utilisateur) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;

        await connection.query(createHistoriqueTableSQL);

        console.log("✅ Connexion et vérification de la base de données réussies !");
    } catch (error) {
        console.error("❌ Erreur d'initialisation de la base :", error.message);
        throw error;
    } finally {
        connection.release();
    }
}

// On exporte le pool ET la fonction d'initialisation
module.exports = { pool, initDatabase };
