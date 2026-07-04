import axios from 'axios';

const getStoredAuth = () => {
    if (typeof window === 'undefined') {
        return { token: null, user: null };
    }

    const token = localStorage.getItem('token') || localStorage.getItem('authToken');
    const rawUser = localStorage.getItem('user') || localStorage.getItem('authUser');

    let user = null;
    if (rawUser) {
        try {
            user = JSON.parse(rawUser);
        } catch {
            user = null;
        }
    }

    return { token, user };
};

const api = axios.create({
    baseURL: 'http://localhost:5000/api',
    headers: {
        'Content-Type': 'application/json'
    }
});

api.interceptors.request.use((config) => {
    const { token, user } = getStoredAuth();

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    if (user?.id || user?.id_utilisateur) {
        config.headers['X-User-Id'] = user.id || user.id_utilisateur;
    }

    return config;
});

export default api;