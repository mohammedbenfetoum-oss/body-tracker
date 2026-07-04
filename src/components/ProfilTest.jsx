import React, { useState } from 'react';
import api from '../api/axiosConfig'; 
import './ProfilTest.css'; // L'importation avec la bonne casse !

const ProfilTest = () => {
    const [formData, setFormData] = useState({
        id_utilisateur: 4, 
        poids_initial: '',
        taille: '',
        age: '',
        seances_semaine: 5,
        but: 'seche'
    });
    const [message, setMessage] = useState('');

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('/profile/save', formData);
            setMessage(response.data.message);
        } catch (error) {
            setMessage(error.response?.data?.message || "Erreur lors de la connexion au serveur");
        }
    };

    return (
        <div className="profil-container">
            <h2>🎯 Configuration du Profil Fitness</h2>
            <form onSubmit={handleSubmit}>
                <div className="form-group">
                    <label>Poids (kg) :</label>
                    <input type="number" step="0.1" name="poids_initial" value={formData.poids_initial} onChange={handleChange} required />
                </div>
                
                <div className="form-group">
                    <label>Taille (cm) :</label>
                    <input type="number" name="taille" value={formData.taille} onChange={handleChange} required />
                </div>
                
                <div className="form-group">
                    <label>Âge :</label>
                    <input type="number" name="age" value={formData.age} onChange={handleChange} required />
                </div>
                
                <div className="form-group">
                    <label>Objectif :</label>
                    <select name="but" value={formData.but} onChange={handleChange}>
                        <option value="seche">Sèche 📉</option>
                        <option value="bulk">Prise de masse 🚀</option>
                        <option value="stabilisation">Maintenance ⚖️</option>
                    </select>
                </div>
                
                <button type="submit" className="btn-submit">Calculer mes besoins</button>
            </form>

            {message && <p className="success-message">{message}</p>}
        </div>
    );
};

export default ProfilTest;