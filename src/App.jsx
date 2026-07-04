import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/NAVBAR.jsx';
import Dashboard from './components/Dashboard.jsx';
import Nutrition from './components/Nutrition.jsx';
import ProfilTest from './components/ProfilTest.jsx';

function App() {
  return (
    <Router>
      <div className="app-layout">
        <Navbar /> 
        
        <main style={{ padding: '20px' }}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/nutrition" element={<Nutrition />} />
            <Route path="/profil" element={<ProfilTest />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;