import React from 'react';
import styles from './Footer.module.css';

const Footer = () => (
  <footer className={styles.footer}>
    <div className={styles.footerContainer}>
      <div className={styles.footerCol}>
        <h3>Jeeva Health</h3>
        <p>Your trusted healthcare platform providing modern digital solutions.</p>
      </div>
      <div className={styles.footerCol}>
        <h4>Quick Links</h4>
        <ul>
          <li><a href="/">Home</a></li>
          <li><a href="/services">Services</a></li>
          <li><a href="/emergency">Emergency</a></li>
          <li><a href="/contact">Contact</a></li>
        </ul>
      </div>
      <div className={styles.footerCol}>
        <h4>Contact</h4>
        <ul>
          <li>📞 +91-9876543210</li>
          <li>✉️ support@jeevahealth.com</li>
        </ul>
      </div>
    </div>
    <div className={styles.footerBottom}>
      © 2026 Jeeva Health. All rights reserved.
    </div>
  </footer>
);
export default Footer;