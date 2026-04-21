import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import NotificationBell from './NotificationBell/NotificationBell';
import styles from './Navbar.module.css';

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className={styles.navbar}>
      <div className={styles.navContainer}>
        <div className={styles.logo}>
          <Link to="/">🏥 Jeeva Health</Link>
        </div>
        <div className={styles.navLinks}>
          <Link to="/">Home</Link>
          <Link to="/services">Services</Link>
          <Link to="/emergency">Emergency</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/about">About</Link>
          {user && (
            <Link to={`/${user.role}-dashboard`}>Dashboard</Link>
          )}
        </div>
        <div className={styles.authButtons}>
          {user ? (
            <>
              <NotificationBell />
              <button onClick={handleLogout} className={styles.logoutBtn}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className={styles.loginBtn}>Login</Link>
              <Link to="/signup" className={styles.signupBtn}>Sign Up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};
export default Navbar;