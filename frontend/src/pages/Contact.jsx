// src/pages/Contact.jsx
import React, { useState } from 'react';
import styles from './Contact.module.css';

const Contact = () => {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 5000);
    setForm({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <div className={styles.contactPage}>
      <div className={styles.hero}>
        <h1>Get in Touch</h1>
        <p>We're here to help and answer any questions you might have.</p>
      </div>

      <div className={styles.contactGrid}>
        {/* Contact Info */}
        <div className={styles.contactInfo}>
          <h2>Contact Information</h2>
          
          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>📍</div>
            <div>
              <h4>Visit Us</h4>
              <p>123 Healthcare Avenue, Whitefield, Bengaluru - 560066</p>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>📞</div>
            <div>
              <h4>Call Us</h4>
              <p>+91-98765-43210 (24/7 Support)</p>
              <p>+91-1800-123-4567 (Toll Free)</p>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>✉️</div>
            <div>
              <h4>Email Us</h4>
              <p>support@jeevahealth.com</p>
              <p>careers@jeevahealth.com</p>
            </div>
          </div>

          <div className={styles.infoCard}>
            <div className={styles.infoIcon}>🕒</div>
            <div>
              <h4>Working Hours</h4>
              <p>Monday - Sunday: 24/7</p>
              <p>Emergency services always available</p>
            </div>
          </div>

          {/* Social Links */}
          <div className={styles.socialLinks}>
            <h4>Follow Us</h4>
            <div className={styles.socialIcons}>
              <a href="#" className={styles.socialIcon}>📘</a>
              <a href="#" className={styles.socialIcon}>📷</a>
              <a href="#" className={styles.socialIcon}>🐦</a>
              <a href="#" className={styles.socialIcon}>💼</a>
            </div>
          </div>
        </div>

        {/* Contact Form */}
        <div className={styles.contactForm}>
          <h2>Send us a Message</h2>
          {submitted && <div className={styles.successMessage}>✅ Message sent! We'll reply within 24 hours.</div>}
          <form onSubmit={handleSubmit}>
            <div className={styles.formRow}>
              <div className={styles.inputGroup}>
                <label>Your Name *</label>
                <input type="text" placeholder="John Doe" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
              </div>
              <div className={styles.inputGroup}>
                <label>Email Address *</label>
                <input type="email" placeholder="john@example.com" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
              </div>
            </div>
            <div className={styles.inputGroup}>
              <label>Subject *</label>
              <input type="text" placeholder="How can we help you?" value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} required />
            </div>
            <div className={styles.inputGroup}>
              <label>Message *</label>
              <textarea placeholder="Describe your query in detail..." value={form.message} onChange={e => setForm({...form, message: e.target.value})} rows="5" required />
            </div>
            <button type="submit" className={styles.submitBtn}>Send Message →</button>
          </form>
        </div>
      </div>

      {/* Map Section */}
      <div className={styles.mapSection}>
        <h3>📍 Find Us Here</h3>
        <div className={styles.mapPlaceholder}>
          <iframe 
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3888.5!2d77.7090!3d12.9716!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bae1670c9b44e6d%3A0xf8dfc3e8517e4fe0!2sBengaluru!5e0!3m2!1sen!2sin!4v1690000000000!5m2!1sen!2sin" 
            width="100%" 
            height="300" 
            style={{ border: 0, borderRadius: '1rem' }} 
            allowFullScreen 
            loading="lazy"
            title="Jeeva Health Location"
          ></iframe>
        </div>
      </div>
    </div>
  );
};

export default Contact;