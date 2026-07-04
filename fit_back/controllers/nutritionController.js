const crypto = require('crypto');
const { pool } = require('../config/db');
const db = require('../config/db'); // Ton import de connexion BDD actuel
const axios = require('axios');
const buildFatSecretAuthorizationHeader = (params) => {
    const consumerKey = process.env.FATSECRET_CLIENT_ID;
    const consumerSecret = process.env.FATSECRET_CLIENT_SECRET;

    if (!consumerKey || !consumerSecret) {
        throw new Error('FatSecret credentials manquantes. Vérifie FATSECRET_CLIENT_ID et FATSECRET_CLIENT_SECRET dans le fichier .env.');
    }

    const oauth = {
        oauth_consumer_key: consumerKey,
        oauth_signature_method: 'HMAC-SHA1',
        oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
        oauth_nonce: crypto.randomBytes(8).toString('hex'),
        oauth_version: '1.0'
    };

    const mergedParams = { ...oauth, ...params };
    const normalized = Object.entries(mergedParams)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
        .join('&');

    const baseString = `GET&${encodeURIComponent('https://platform.fatsecret.com/rest/server.api')}&${encodeURIComponent(normalized)}`;
    const signingKey = `${encodeURIComponent(consumerSecret)}&`;
    const signature = crypto.createHmac('sha1', signingKey).update(baseString).digest('base64');

    return `OAuth oauth_consumer_key="${encodeURIComponent(consumerKey)}", oauth_signature_method="HMAC-SHA1", oauth_timestamp="${oauth.oauth_timestamp}", oauth_nonce="${oauth.oauth_nonce}", oauth_version="1.0", oauth_signature="${encodeURIComponent(signature)}"`;
};

const normalizeFatSecretFood = (food) => {
    const serving = food?.serving || {};
    const calories = Number(serving?.calories ?? food?.calories ?? food?.food_calories ?? 0);
    const protein = Number(serving?.protein ?? food?.protein ?? food?.protein_100g ?? 0);
    const carbs = Number(serving?.carbohydrate ?? food?.carbohydrate ?? food?.carbs_100g ?? 0);
    const fat = Number(serving?.fat ?? food?.fat ?? food?.fat_100g ?? 0);

    return {
        id: food?.food_id || food?.id || null,
        name: food?.food_name || food?.name || 'Aliment',
        calories: Number.isFinite(calories) ? calories : 0,
        proteins: Number.isFinite(protein) ? protein : 0,
        carbs: Number.isFinite(carbs) ? carbs : 0,
        fat: Number.isFinite(fat) ? fat : 0,
        source: 'fatsecret'
    };
};

const searchFatSecretFoods = async (query, limit = 10) => {
    console.log('[searchFatSecretFoods] Called with query:', query);
    const authorizationHeader = buildFatSecretAuthorizationHeader({
        method: 'foods.search',
        search_expression: query,
        format: 'json',
        max_results: limit
    });

    const url = new URL('https://platform.fatsecret.com/rest/server.api');
    url.searchParams.set('method', 'foods.search');
    url.searchParams.set('search_expression', query);
    url.searchParams.set('format', 'json');
    url.searchParams.set('max_results', String(limit));

    console.log('[FatSecret] URL:', url.toString().substring(0, 100) + '...');
    console.log('[FatSecret] Auth Header (first 50 chars):', authorizationHeader.substring(0, 50));

    const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
            Authorization: authorizationHeader
        }
    });

    if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(`FatSecret returned ${response.status}: ${text}`);
    }

    const payload = await response.json();
    console.log('[FatSecret API Response]', JSON.stringify(payload, null, 2));
    const foods = payload?.foods?.food;
    if (!foods) {
        console.log('[FatSecret] No foods in response for query:', query);
        return [];
    }

    const normalizedFoods = Array.isArray(foods) ? foods : [foods];
    return normalizedFoods.map(normalizeFatSecretFood);
};

const searchLocalCustomFoods = async (query, limit = 10) => {
    const search = `%${query}%`;
    const [rows] = await pool.query(
        'SELECT id_aliment, nom, calories_100g AS calories, proteines_100g AS proteins, glucides_100g AS carbs, lipides_100g AS fat, source FROM aliments_personnalises WHERE nom LIKE ? ORDER BY nom LIMIT ?',
        [search, limit]
    );

    return rows.map((row) => ({
        id: row.id_aliment,
        name: row.nom,
        calories: Number(row.calories) || 0,
        proteins: Number(row.proteins) || 0,
        carbs: Number(row.carbs) || 0,
        fat: Number(row.fat) || 0,
        source: row.source || 'personnalise'
    }));
};

 let fatSecretToken = null;

// Fonction interne pour récupérer le Token OAuth2 de FatSecret
async function getFatSecretToken() {
    const clientId = process.env.FATSECRET_CLIENT_ID;
    const clientSecret = process.env.FATSECRET_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
        console.error("❌ Erreur : Clés FatSecret manquantes dans le fichier .env");
        return null;
    }

    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    try {
        const params = new URLSearchParams();
        params.append('grant_type', 'client_credentials');
        params.append('scope', 'food');

        const res = await axios.post('https://oauth.fatsecret.com/connect/token', 
            params, 
            {
                headers: {
                    'Authorization': `Basic ${credentials}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            }
        );
        fatSecretToken = res.data.access_token;
        console.log("🚀 Token FatSecret généré avec succès !");
        return fatSecretToken;
    } catch (err) {
        console.error("❌ Erreur d'authentification FatSecret :", err.response?.data || err.message);
        return null;
    }
}

// CONTRÔLEUR : RECHERCHE HYBRIDE (MySQL -> FatSecret)
const searchAliments = async (req, res) => {
    const query = req.query.term;
    if (!query) {
        return res.status(400).json({ error: "Terme de recherche manquant" });
    }

    try {
        // 1. RECHERCHE D'ABORD DANS TA TABLE MYSQL LOCAL
        // (Vérifie bien que ta table s'appelle 'aliments_personnalises' ou adapte le nom)
        const sql = "SELECT * FROM aliments_personnalises WHERE nom LIKE ?";
        
        db.query(sql, [`%${query}%`], async (err, localResults) => {
            if (err) {
                console.error("Erreur MySQL :", err);
                return res.status(500).json({ error: "Erreur lors de la recherche locale" });
            }

            // Si on trouve des correspondances dans MySQL, on les renvoie directement au front
            if (localResults && localResults.length > 0) {
                const formattedLocal = localResults.map(item => ({
                    source: 'local',
                    id: item.id,
                    nom: item.nom,
                    proteines: item.proteines,
                    glucides: item.glucides,
                    lipides: item.lipides,
                    calories: item.calories
                }));
                return res.json(formattedLocal);
            }

            // 2. SI RIEN DANS MYSQL -> ON APPELLE L'API INTERNATIONALE FATSECRET
            console.log(`🔍 Aucun résultat local pour "${query}". Bascule sur FatSecret...`);
            
            if (!fatSecretToken) {
                await getFatSecretToken();
            }

            if (!fatSecretToken) {
                return res.status(500).json({ error: "Impossible de s'authentifier auprès de FatSecret" });
            }

            try {
                const fsResponse = await axios.get('https://platform.fatsecret.com/rest/server.api', {
                    params: {
                        method: 'foods.search',
                        search_expression: query,
                        format: 'json'
                    },
                    headers: {
                        'Authorization': `Bearer ${fatSecretToken}`
                    }
                });

                const foods = fsResponse.data.foods?.food || [];
                
                // Si l'API renvoie un seul objet au lieu d'un tableau (cas fréquent chez FatSecret)
                const foodsArray = Array.isArray(foods) ? foods : [foods];

                // On formate la réponse de l'API pour l'adapter au Frontend
                const formattedFS = foodsArray.map(f => ({
                    source: 'api',
                    id: f.food_id,
                    nom: f.food_name,
                    description: f.food_description // Contient les macros textuelles (ex: "Per 100g - 120kcal...")
                }));

                return res.json(formattedFS);

            } catch (apiErr) {
                // Si le token a expiré (Erreur 401), on le vide pour le regénérer au prochain essai
                if (apiErr.response && apiErr.response.status === 401) {
                    fatSecretToken = null;
                }
                console.error("Erreur API FatSecret :", apiErr.message);
                return res.status(500).json({ error: "Erreur lors de l'appel à l'API externe" });
            }
        });

    } catch (globalErr) {
        console.error("Erreur serveur globale :", globalErr);
        res.status(500).json({ error: "Erreur interne du serveur" });
    }
};

// Exporte bien searchAliments avec tes autres fonctions en bas de ton fichier
module.exports = {
    // ... tes autres fonctions (addRepas, getSuivis, etc.)
    searchAliments,
    // ...
};

const addCustomAliment = async (req, res) => {
    try {
        const { nom, calories, proteines, glucides, lipides } = req.body;
        const idUtilisateur = req.body.id_utilisateur || req.headers['x-user-id'] || null;

        if (!nom || !calories) {
            return res.status(400).json({ message: 'Le nom et les calories du produit sont obligatoires.' });
        }

        const sql = `
            INSERT INTO aliments_personnalises (id_utilisateur, nom, calories_100g, proteines_100g, glucides_100g, lipides_100g, source)
            VALUES (?, ?, ?, ?, ?, ?, 'personnalise')
        `;

        const [result] = await pool.query(sql, [
            idUtilisateur || null,
            nom,
            Number(calories) || 0,
            Number(proteines) || 0,
            Number(glucides) || 0,
            Number(lipides) || 0
        ]);

        return res.status(201).json({
            message: 'Aliment personnalisé enregistré',
            data: {
                id: result.insertId,
                name: nom,
                calories: Number(calories) || 0,
                proteins: Number(proteines) || 0,
                carbs: Number(glucides) || 0,
                fat: Number(lipides) || 0,
                source: 'personnalise'
            }
        });
    } catch (error) {
        console.error('Erreur d’ajout d’aliment personnalisé :', error);
        return res.status(500).json({ message: 'Erreur d’ajout d’aliment personnalisé', error: error.message });
    }
};

// Ajouter un nouveau repas
const addRepas = async (req, res) => {
    try {
        // id_suivi permet de lier ce repas à la journée de l'utilisateur
        const { id_suivi, nom_repas, heure, total_calories, est_favori, photo_url } = req.body;

        // Vérification des champs minimums obligatoires selon ton modèle MySQL
        if (!id_suivi || !nom_repas) {
            return res.status(400).json({ 
                message: "Le nom du repas et l'identifiant du suivi quotidien sont obligatoires." 
            });
        }

        const sql = `
            INSERT INTO repas (id_suivi, nom_repas, heure, total_calories, est_favori, photo_url) 
            VALUES (?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(sql, [
            id_suivi, 
            nom_repas, 
            heure || null, 
            total_calories || 0, 
            est_favori || 0, 
            photo_url || null
        ]);

        res.status(201).json({
            message: "Repas enregistré avec succès ! 🍳",
            id_repas: result.insertId
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de l'ajout du repas.", 
            error: error.message 
        });
    }
};

// Récupérer tous les suivis quotidiens pour voir leurs IDs
const getSuivis = async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT id_suivi, id_utilisateur, date_jour FROM suivi_quotidien');
        res.status(200).json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Créer une nouvelle journée de suivi quotidien
const createSuivi = async (req, res) => {
    try {
        const { id_utilisateur, date_jour, poids_du_jour, nombre_pas, calories_brulees } = req.body;

        // Validation : l'id de l'utilisateur et la date sont obligatoires
        if (!id_utilisateur || !date_jour) {
            return res.status(400).json({ 
                message: "L'identifiant utilisateur et la date du jour sont obligatoires." 
            });
        }

        const sql = `
            INSERT INTO suivi_quotidien (id_utilisateur, date_jour, poids_du_jour, nombre_pas, calories_brulees) 
            VALUES (?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(sql, [
            id_utilisateur,
            date_jour, // Format attendu par MySQL : "YYYY-MM-DD"
            poids_du_jour || null,
            nombre_pas || 0,
            calories_brulees || 0
        ]);

        res.status(201).json({
            message: "Nouvelle journée de suivi initialisée avec succès ! 📅",
            id_suivi: result.insertId // C'est cet ID qu'on va récupérer !
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de la création du suivi quotidien.", 
            error: error.message 
        });
    }
};

// Ajouter un ingrédient à un repas existant
const addIngredient = async (req, res) => {
    try {
        const { id_repas, nom, grammage, cal_pour_100g, proteines_100g, lipides_100g, glucides_100g, source } = req.body;

        // Validation : l'id du repas, le nom, le grammage et les calories sont obligatoires
        if (!id_repas || !nom || !grammage || !cal_pour_100g) {
            return res.status(400).json({ 
                message: "L'identifiant du repas, le nom, le grammage et les calories pour 100g sont obligatoires." 
            });
        }

        const sql = `
            INSERT INTO ingredient (id_repas, nom, grammage, cal_pour_100g, proteines_100g, lipides_100g, glucides_100g, source) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(sql, [
            id_repas,
            nom,
            grammage,
            cal_pour_100g,
            proteines_100g || null,
            lipides_100g || null,
            glucides_100g || null,
            source || 'manuel'
        ]);

        res.status(201).json({
            message: "Ingrédient ajouté avec succès au repas ! 🍗",
            id_ingredient: result.insertId
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors de l'ajout de l'ingrédient.", 
            error: error.message 
        });
    }
};

// Obtenir le bilan nutritionnel complet d'une journée de suivi
 // Obtenir le bilan nutritionnel simplifié (somme directe des repas et mouvements)
 // Obtenir le bilan avec calcul automatique des calories brûlées par les pas
const getBilanJournalier = async (req, res) => {
    try {
        const { id_suivi } = req.params;

        if (!id_suivi) {
            return res.status(400).json({ message: "L'identifiant du suivi est obligatoire." });
        }

        // 1. Récupérer le suivi (poids, pas, métabolisme de base) et la somme des repas
        const sqlRepas = `
            SELECT 
                s.id_suivi,
                DATE_FORMAT(s.date_jour, '%Y-%m-%d') AS date_jour,
                s.poids_du_jour,
                s.nombre_pas,
                s.calories_brulees AS métabolisme_de_base,
                IFNULL(SUM(r.total_calories), 0) AS total_calories_repas
            FROM suivi_quotidien s
            LEFT JOIN repas r ON s.id_suivi = r.id_suivi
            WHERE s.id_suivi = ?
            GROUP BY s.id_suivi;
        `;

        const [repasRows] = await pool.query(sqlRepas, [id_suivi]);

        if (repasRows.length === 0) {
            return res.status(404).json({ message: "Aucun suivi trouvé avec cet identifiant." });
        }

        const bilan = repasRows[0];

        // 2. Récupérer les calories des entraînements (table mouvement)
        const sqlMouvements = `
            SELECT IFNULL(SUM(calories_estimees), 0) AS total_calories_sport 
            FROM mouvement 
            WHERE id_suivi = ?;
        `;
        const [mouvRows] = await pool.query(sqlMouvements, [id_suivi]);
        const caloriesSport = mouvRows[0].total_calories_sport;

        // 3. 🏃‍♂️ LE CALCULATEUR DE PAS AUTOMATIQUE
        // On estime qu'1 pas = 0.04 calories (donc 10 000 pas = 400 kcal brûlées)
        const caloriesBruleesParPas = Math.round(Number(bilan.nombre_pas || 0) * 0.04);

        // 4. Calcul de la dépense totale de la journée
        // Forcer les valeurs en nombres pour éviter la concaténation de chaînes renvoyées par MySQL
        const metabolismeBase = Number(bilan.métabolisme_de_base) || 0;
        const caloriesSportNum = Number(caloriesSport) || 0;
        const totalDepenseJournee = metabolismeBase + caloriesSportNum + caloriesBruleesParPas;
        
        // Balance nette : Repas - Dépenses totales (force également la valeur des calories consommées)
        const caloriesConsommees = Number(bilan.total_calories_repas) || 0;
        const balanceCaloriqueNette = caloriesConsommees - totalDepenseJournee;

        res.status(200).json({
            message: "Bilan journalier avec calculateur de pas synchronisé ! 📊🏃‍♂️",
            donnees: {
                id_suivi: bilan.id_suivi,
                date: bilan.date_jour,
                poids: bilan.poids_du_jour,
                nombre_pas_enregistres: Number(bilan.nombre_pas) || 0,
                calories_consommees_repas: caloriesConsommees,
                details_depenses: {
                    metabolisme_de_base: metabolismeBase,
                    sport_entrainement: caloriesSportNum,
                    marche_pas_calculateur: caloriesBruleesParPas, // Exemple : +400 kcal pour 10 000 pas
                    total_depense_reelle: totalDepenseJournee
                },
                balance_calorique_nette: balanceCaloriqueNette // Plus ce chiffre est négatif, plus ta sèche avance !
            }
        });

    } catch (error) {
        res.status(500).json({ 
            message: "Erreur lors du calcul du bilan journalier.", 
            error: error.message 
        });
    }
};
// N'oublie pas d'ajouter getBilanJournalier à tes exports tout en bas :
module.exports = { addRepas, getSuivis, createSuivi, addIngredient, getBilanJournalier, searchAliments, addCustomAliment };