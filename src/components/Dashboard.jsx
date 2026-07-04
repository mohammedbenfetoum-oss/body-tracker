import React, { useState, useEffect } from 'react';
import api from '../api/axiosConfig';
import './Dashboard.css';

const DEFAULT_USER_ID = 1;

const formatNumber = (value, digits = 0) => {
    const number = Number(value);
    if (Number.isNaN(number)) {
        return '--';
    }
    return number.toFixed(digits);
};

const getStoredUser = () => {
    if (typeof window === 'undefined') {
        return null;
    }

    const rawUser = localStorage.getItem('user') || localStorage.getItem('authUser');
    if (rawUser) {
        try {
            return JSON.parse(rawUser);
        } catch {
            return null;
        }
    }

    const token = localStorage.getItem('token') || localStorage.getItem('authToken');
    if (!token) {
        return null;
    }

    try {
        const payload = token.split('.')[1];
        if (!payload) {
            return null;
        }
        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(window.atob(normalized));
        return decoded?.id ? { id: decoded.id } : null;
    } catch {
        return null;
    }
};

const Dashboard = () => {
    const [stats, setStats] = useState({
        poidsActuel: '--',
        objectifPoids: '--',
        caloriesBut: '--',
        joursRestants: 32,
        balance: '--',
        derniereDate: '--',
        objectif: 'À définir'
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [userLabel, setUserLabel] = useState('Utilisateur');

    useEffect(() => {
        const fetchDashboardData = async () => {
            setLoading(true);
            setError('');

            try {
                const storedUser = getStoredUser();
                const resolvedUserId = storedUser?.id || storedUser?.id_utilisateur || DEFAULT_USER_ID;
                const userName = [storedUser?.prenom, storedUser?.nom].filter(Boolean).join(' ') || storedUser?.email || 'Utilisateur';
                setUserLabel(userName);

                const [profileResult, suivisResult, historyResult] = await Promise.all([
                    api.get(`/profile/${resolvedUserId}`).catch((err) => {
                        if (err.response?.status === 404) {
                            return { data: null };
                        }
                        throw err;
                    }),
                    api.get('/nutrition/suivis').catch(() => ({ data: [] })),
                    api.get(`/historique/user/${resolvedUserId}`).catch(() => ({ data: { donnees: [] } }))
                ]);

                const profile = profileResult?.data || null;
                const suivis = Array.isArray(suivisResult?.data) ? suivisResult.data : [];
                const historyEntries = Array.isArray(historyResult?.data?.donnees) ? historyResult.data.donnees : [];

                const userSuivis = suivis.filter((item) => Number(item.id_utilisateur) === Number(resolvedUserId));
                const latestSuivi = [...userSuivis].sort((a, b) => String(b.date_jour || '').localeCompare(String(a.date_jour || '')))[0];

                let bilan = null;
                if (latestSuivi?.id_suivi) {
                    const bilanResponse = await api.get(`/nutrition/bilan/${latestSuivi.id_suivi}`).catch(() => ({ data: null }));
                    bilan = bilanResponse?.data?.donnees || null;
                }

                const latestEntry = historyEntries[0];
                const poidsActuel = latestEntry?.poids ?? profile?.poids_initial ?? 80;
                const objectifPoids = profile?.but === 'seche'
                    ? Math.max(0, Number(poidsActuel) - 4)
                    : profile?.but === 'bulk'
                        ? Number(poidsActuel) + 3
                        : Number(poidsActuel);
                const caloriesBut = profile?.calories_cibles || (profile?.but === 'seche' ? 2100 : profile?.but === 'bulk' ? 3000 : 2200);
                const balanceValue = Number(bilan?.balance_calorique_nette);
                const balance = Number.isNaN(balanceValue) ? '--' : `${balanceValue > 0 ? '+' : ''}${formatNumber(balanceValue, 0)} kcal`;
                const objectifLabel = profile?.but === 'seche'
                    ? 'Sèche'
                    : profile?.but === 'bulk'
                        ? 'Prise de masse'
                        : profile?.but === 'stabilisation'
                            ? 'Stabilisation'
                            : 'À définir';

                const now = new Date();
                const targetDate = new Date(now.getFullYear(), 7, 1);
                const joursRestants = Math.max(0, Math.ceil((targetDate - now) / (1000 * 60 * 60 * 24)));

                setStats({
                    poidsActuel: formatNumber(poidsActuel, 1),
                    objectifPoids: formatNumber(objectifPoids, 1),
                    caloriesBut: formatNumber(caloriesBut, 0),
                    joursRestants,
                    balance,
                    derniereDate: latestSuivi?.date_jour || latestEntry?.date_check || 'Aucune donnée',
                    objectif: objectifLabel
                });
            } catch (err) {
                console.error('Erreur lors de la récupération du dashboard :', err);
                setError('Impossible de charger les données pour le moment.');
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardData();
    }, []);

    if (loading) {
        return (
            <div className="dashboard-container">
                <p style={{ textAlign: 'center' }}>Chargement de tes stats... ⏳</p>
            </div>
        );
    }

    return (
        <div className="dashboard-container">
            <header className="dashboard-header">
                <h1>Tableau de Bord ⚡</h1>
                <p>Prêt pour l'entraînement ? Voici ton suivi en temps réel.</p>
                <p className="dashboard-subtitle">Utilisateur : {userLabel}</p>
                <p className="dashboard-subtitle">Dernière mise à jour : {stats.derniereDate}</p>
            </header>

            {error ? <p className="dashboard-error">{error}</p> : null}

            <div className="dashboard-grid">
                <div className="stat-card calories">
                    <h3>Nutrition du jour</h3>
                    <div className="main-stat">{stats.caloriesBut} <span className="unit">kcal</span></div>
                    <p>Objectif synchronisé 📉</p>
                </div>

                <div className="stat-card weight">
                    <h3>Suivi du Poids</h3>
                    <div className="main-stat">{stats.poidsActuel} <span className="unit">kg</span></div>
                    <p>Objectif : {stats.objectifPoids} kg</p>
                </div>

                <div className="stat-card countdown">
                    <h3>Objectif 1er Août 🏆</h3>
                    <div className="main-stat">{stats.joursRestants} <span className="unit">jours</span></div>
                    <p>Objectif : {stats.objectif}</p>
                </div>

                <div className="stat-card calories">
                    <h3>Équilibre calorique</h3>
                    <div className="main-stat">{stats.balance}</div>
                    <p>Basé sur ton dernier bilan journalier</p>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;