import React from 'react';
import { NavLink } from 'react-router-dom';
import './NAVBAR.css';

const Navbar = () => {
    return (
        <nav className="navbar">
            <div className="navbar-links">
                <NavLink to="/" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
                    📊 Tableau de Bord
                </NavLink>

                <NavLink to="/nutrition" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
                    🍳 Repas & Macros
                </NavLink>

                <NavLink to="/profil" className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}>
                    ⚙️ Mon Profil
                </NavLink>
            </div>
        </nav>
    );
};

export default Navbar;
