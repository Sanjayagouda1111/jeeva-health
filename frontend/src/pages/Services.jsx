// src/pages/Services.jsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './Services.module.css';

const Services = () => {
  const [selectedService, setSelectedService] = useState(null);

  const services = [
    {
      id: 1,
      icon: '🩺',
      title: 'Doctor Consultation',
      description: 'Connect with top specialists through video or in-person consultations. Get accurate diagnosis and treatment plans from the comfort of your home.',
      features: ['24/7 availability', 'Prescription delivery', 'Follow-up visits'],
      price: '₹499',
      popular: true,
      color: '#3b82f6'
    },
    {
      id: 2,
      icon: '🚑',
      title: 'Emergency Services',
      description: 'Immediate medical assistance with our rapid response team. Ambulance reaches your location within minutes in critical situations.',
      features: ['24/7 ambulance', 'Trained paramedics', 'ICU on wheels'],
      price: '₹999+',
      popular: false,
      color: '#ef4444'
    },
    {
      id: 3,
      icon: '💊',
      title: 'Pharmacy Delivery',
      description: 'Order genuine medicines online and get them delivered to your doorstep within hours. Free delivery on orders above ₹500.',
      features: ['100% genuine', 'Express delivery', 'Medicine reminders'],
      price: 'Free Delivery',
      popular: true,
      color: '#10b981'
    },
    {
      id: 4,
      icon: '🔬',
      title: 'Lab Tests at Home',
      description: 'Book diagnostic tests and get samples collected from your home. Reports delivered online within 24 hours.',
      features: ['Certified labs', 'Home collection', 'Digital reports'],
      price: '₹199+',
      popular: false,
      color: '#8b5cf6'
    },
    {
      id: 5,
      icon: '❤️',
      title: 'Home Nursing',
      description: 'Professional nurses for post-operative care, elderly care, and chronic illness management at home.',
      features: ['24/7 care', 'Trained nurses', 'Medical equipment'],
      price: '₹799/day',
      popular: false,
      color: '#ec489a'
    },
    {
      id: 6,
      icon: '🧘',
      title: 'Wellness Programs',
      description: 'Personalized wellness plans including yoga, meditation, diet consultation, and mental health support.',
      features: ['Expert coaches', 'Custom plans', 'Progress tracking'],
      price: '₹2,999/month',
      popular: true,
      color: '#f59e0b'
    }
  ];

  return (
    <div className={styles.servicesPage}>
      {/* Hero Section */}
      <div className={styles.hero}>
        <h1>Our Healthcare Services</h1>
        <p>Comprehensive medical care tailored to your needs – available anytime, anywhere.</p>
      </div>

      {/* Stats Bar */}
      <div className={styles.statsBar}>
        <div className={styles.stat}>
          <span className={styles.statNumber}>500+</span>
          <span className={styles.statLabel}>Expert Doctors</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>50k+</span>
          <span className={styles.statLabel}>Happy Patients</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>24/7</span>
          <span className={styles.statLabel}>Support Available</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statNumber}>30min</span>
          <span className={styles.statLabel}>Avg Response Time</span>
        </div>
      </div>

      {/* Services Grid */}
      <div className={styles.servicesGrid}>
        {services.map(service => (
          <div 
            key={service.id} 
            className={`${styles.serviceCard} ${service.popular ? styles.popular : ''}`}
            onMouseEnter={() => setSelectedService(service.id)}
            onMouseLeave={() => setSelectedService(null)}
          >
            {service.popular && <div className={styles.popularBadge}>🔥 Most Popular</div>}
            <div className={styles.serviceIcon} style={{ background: `${service.color}20`, color: service.color }}>
              {service.icon}
            </div>
            <h3>{service.title}</h3>
            <p>{service.description}</p>
            <div className={styles.features}>
              {service.features.map((feature, idx) => (
                <span key={idx} className={styles.feature}>✓ {feature}</span>
              ))}
            </div>
            <div className={styles.price}>{service.price}</div>
            <Link to="/login" className={styles.bookBtn}>Book Now →</Link>
          </div>
        ))}
      </div>

      {/* Why Choose Us Section */}
      <div className={styles.whyChooseUs}>
        <h2>Why Choose Jeeva Health?</h2>
        <div className={styles.featuresGrid}>
          <div className={styles.featureItem}>
            <div className={styles.featureIcon}>⭐</div>
            <h4>Trusted by 50,000+</h4>
            <p>Patients across India trust us for quality healthcare</p>
          </div>
          <div className={styles.featureItem}>
            <div className={styles.featureIcon}>🕒</div>
            <h4>24/7 Availability</h4>
            <p>Emergency services available round the clock</p>
          </div>
          <div className={styles.featureItem}>
            <div className={styles.featureIcon}>💳</div>
            <h4>Secure Payments</h4>
            <p>100% secure transactions with multiple payment options</p>
          </div>
          <div className={styles.featureItem}>
            <div className={styles.featureIcon}>📱</div>
            <h4>Easy Booking</h4>
            <p>Book appointments in less than 2 minutes</p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className={styles.cta}>
        <h3>Ready to experience quality healthcare?</h3>
        <p>Join thousands of satisfied patients who trust Jeeva Health</p>
        <Link to="/signup" className={styles.ctaBtn}>Get Started Free →</Link>
      </div>
    </div>
  );
};

export default Services;