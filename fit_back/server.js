require('dotenv').config();
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
// Load .env as early as possible so controllers/routes see env vars
dotenv.config();
const { initDatabase } = require('./config/db');
const nutritionRoutes = require('./routes/nutritionRoute');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
 
// Debug middleware
app.use((req, res, next) => {
    console.error(`[DEBUG] ${req.method} ${req.path}`);
    next();
});

 app.use('/api/aliments', nutritionRoutes);

app.get('/', (req, res) => {
    res.json({ message: 'Backend fitness_app démarré avec succès.' });
});

const port = process.env.PORT || 5000;

initDatabase()
    .then(() => {
        app.listen(port, () => {
            console.log(`Backend démarré sur http://localhost:${port}`);
        });
    })
    .catch((error) => {
        console.error('Impossible d initialiser la base de données :', error);
        process.exit(1);
    });
