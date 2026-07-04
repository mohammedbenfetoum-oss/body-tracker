import React, { useState, useEffect } from 'react';
import api from '../api/axiosConfig';
import './Nutrition.css';

const Nutrition = () => {
    const [recherche, setRecherche] = useState('');
    const [resultats, setResultats] = useState([]);
    const [alimentSelectionne, setAlimentSelectionne] = useState(null);
    const [grammes, setGrammes] = useState('');
    const [loading, setLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [showCustomForm, setShowCustomForm] = useState(false);
    const [message, setMessage] = useState('');

    const [customFood, setCustomFood] = useState({
        nom: '',
        calories: '',
        proteines: '',
        glucides: '',
        lipides: ''
    });

    const [repasCalcule, setRepasCalcule] = useState({
        nom: '', proteines: 0, glucides: 0, lipides: 0, calories: 0
    });

    useEffect(() => {
        // 1. Si la recherche est trop courte, on nettoie tout et on s'arrête
        if (recherche.length < 3) {
            setResultats([]);
            setShowSuggestions(false);
            setShowCustomForm(false);
            setMessage('');
            return;
        }

        // 2. Déclenchement du Debounce pour ne pas surcharger le serveur
        const delayDebounceFn = setTimeout(async () => {
            setLoading(true);
            setMessage('');

            try {
                // Envoi de la requête au backend hybride (MySQL + FatSecret)
                const response = await api.get('/aliments/search', {
                    params: { term: recherche }
                });

                // Le backend renvoie directement un tableau d'éléments formatés
                const items = Array.isArray(response.data) ? response.data : [];

                setResultats(items);
                setShowSuggestions(true);
                setShowCustomForm(items.length === 0);

                if (items.length === 0) {
                    setMessage("Aucun aliment trouvé. Vous pouvez l'ajouter manuellement.");
                }
            } catch (error) {
                console.error("Erreur API nutrition :", error);
                setResultats([]);
                setShowSuggestions(true);
                setShowCustomForm(true);
                setMessage("Impossible d'atteindre le service de nutrition pour le moment.");
            } finally {
                setLoading(false);
            }
        }, 500);

        // 3. Nettoyage du timer si l'utilisateur re-frappe une touche avant 500ms
        return () => clearTimeout(delayDebounceFn);
    }, [recherche]);

    const selectionnerAliment = (produit) => {
        const infos = {
            nom: produit.nom || 'Aliment',
            proteines: Number(produit.proteines || produit.proteines_100g || 0),
            glucides: Number(produit.glucides || produit.glucides_100g || 0),
            lipides: Number(produit.lipides || produit.lipides_100g || 0),
            calories: Number(produit.calories || produit.calories_100g || 0)
        };

        setAlimentSelectionne(infos);
        setResultats([]);
        setShowSuggestions(false);
        setShowCustomForm(false);
        setRecherche(infos.nom);
        setMessage('');
        if (grammes) {
            recalculer(infos, grammes);
        }
    };

    const handleGrammesChange = (e) => {
        const g = e.target.value;
        setGrammes(g);
        if (alimentSelectionne) {
            recalculer(alimentSelectionne, g);
        }
    };

    const recalculer = (aliment, poids) => {
        const ratio = poids / 100;
        setRepasCalcule({
            nom: aliment.nom,
            proteines: Math.round(aliment.proteines * ratio * 10) / 10,
            glucides: Math.round(aliment.glucides * ratio * 10) / 10,
            lipides: Math.round(aliment.lipides * ratio * 10) / 10,
            calories: Math.round(aliment.calories * ratio)
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        alert(`Repas validé : ${repasCalcule.nom} - ${repasCalcule.calories} kcal`);
        setRecherche('');
        setAlimentSelectionne(null);
        setGrammes('');
        setResultats([]);
        setShowSuggestions(false);
        setShowCustomForm(false);
        setMessage('');
        setRepasCalcule({ nom: '', proteines: 0, glucides: 0, lipides: 0, calories: 0 });
    };

    const handleCustomFoodSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('/aliments/custom', {
                nom: customFood.nom,
                calories: customFood.calories,
                proteines: customFood.proteines,
                glucides: customFood.glucides,
                lipides: customFood.lipides
            });

            const created = response.data?.data;
            if (created) {
                selectionnerAliment({
                    name: created.nom,
                    proteines: created.proteines,
                    carbs: created.glucides,
                    fat: created.lipides,
                    calories: created.calories
                });
                setCustomFood({ nom: '', calories: '', proteines: '', glucides: '', lipides: '' });
                setMessage('Aliment personnalisé ajouté avec succès.');
            }
        } catch (error) {
            console.error("Erreur ajout aliment personnalisé :", error);
            setMessage("Impossible d'ajouter cet aliment personnalisé.");
        }
    };

    return (
        <div className="nutrition-container">
            <h2>Journal Nutritionnel</h2>
            <p className="nutrition-subtitle">Recherche via FatSecret et aliments personnalisés enregistrés en base MySQL.</p>

            <div className="form-group">
                <label>Rechercher un aliment :</label>
                <input
                    type="text"
                    placeholder="Ex: poulet, riz, yaourt..."
                    value={recherche}
                    onChange={(e) => {
                        setRecherche(e.target.value);
                        setShowSuggestions(true);
                    }}
                />
            </div>

            {loading && <span className="loading-text">Recherche en cours...</span>}
            {message && <p className="message-text">{message}</p>}

            {showSuggestions && recherche.length >= 3 && (
                <ul className="suggestions-list">
                    {resultats.length > 0 ? (
                        resultats.map((prod, index) => (
                            <li key={prod.id || index} onClick={() => selectionnerAliment(prod)}>
                                <span className="food-name">{prod.nom || 'Sans nom'}</span>
                                <span className="food-source">
                                    {prod.source === 'local' ? '🏠 Perso' : '🌐 FatSecret'}
                                </span>
                            </li>
                        ))
                    ) : (
                        !loading && <li className="suggestion-empty">Aucun aliment trouvé.</li>
                    )}
                </ul>
            )}

            {showCustomForm && recherche.length >= 3 && (
                <form className="custom-food-card" onSubmit={handleCustomFoodSubmit}>
                    <h3>Ajouter un aliment personnalisé</h3>
                    <div className="custom-grid">
                        <input
                            type="text"
                            placeholder="Nom"
                            value={customFood.nom}
                            onChange={(e) => setCustomFood({ ...customFood, nom: e.target.value })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Calories / 100g"
                            value={customFood.calories}
                            onChange={(e) => setCustomFood({ ...customFood, calories: e.target.value })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Protéines"
                            value={customFood.proteines}
                            onChange={(e) => setCustomFood({ ...customFood, proteines: e.target.value })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Glucides"
                            value={customFood.glucides}
                            onChange={(e) => setCustomFood({ ...customFood, glucides: e.target.value })}
                            required
                        />
                        <input
                            type="number"
                            placeholder="Lipides"
                            value={customFood.lipides}
                            onChange={(e) => setCustomFood({ ...customFood, lipides: e.target.value })}
                            required
                        />
                    </div>
                    <button type="submit" className="btn-nutrition">Enregistrer l'aliment</button>
                </form>
            )}

            <div className="form-group">
                <label>Quantité (en grammes) :</label>
                <input
                    type="number"
                    placeholder="Ex: 150"
                    value={grammes}
                    onChange={handleGrammesChange}
                    disabled={!alimentSelectionne}
                />
            </div>

            <hr className="separator" />

            <form onSubmit={handleSubmit} className="nutrition-form">
                <div className="macros-grid">
                    <div className="form-group">
                        <label>Protéines (g)</label>
                        <div className="macro-box prot">{repasCalcule.proteines}g</div>
                    </div>
                    <div className="form-group">
                        <label>Glucides (g)</label>
                        <div className="macro-box glu">{repasCalcule.glucides}g</div>
                    </div>
                    <div className="form-group">
                        <label>Lipides (g)</label>
                        <div className="macro-box lip">{repasCalcule.lipides}g</div>
                    </div>
                </div>

                <div className="total-calories-box">
                    Total : <span>{repasCalcule.calories} kcal</span>
                </div>

                <button type="submit" className="btn-nutrition" disabled={!grammes}>
                    Valider le repas
                </button>
            </form>
        </div>
    );
};

export default Nutrition;