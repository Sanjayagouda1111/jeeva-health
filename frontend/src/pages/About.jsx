// src/pages/About.jsx
import React from 'react';
import { Link } from 'react-router-dom';
import styles from './About.module.css';

const About = () => {
  const milestones = [
    { year: '2020', event: 'Company Founded', description: 'Jeeva Health started with a mission to make healthcare accessible to all' },
    { year: '2021', event: 'First 10,000 Patients', description: 'Reached 10,000 happy patients across Bengaluru' },
    { year: '2022', event: 'Pan-India Expansion', description: 'Expanded services to 15+ cities across India' },
    { year: '2023', event: '50,000+ Patients', description: 'Surpassed 50,000 patients with 98% satisfaction rate' },
    { year: '2024', event: 'AI-Powered Platform', description: 'Launched AI-driven doctor matching and smart scheduling' }
  ];

  const team = [
    { name: 'Dr. Meera Sharma', role: 'Founder & CEO', icon: '👩‍⚕️', bio: 'Former AIIMS cardiologist with 15+ years experience' },
    { name: 'Rajesh Khanna', role: 'CTO', icon: '👨‍💻', bio: 'Ex-Google engineer passionate about health tech' },
    { name: 'Dr. Priya Singh', role: 'Medical Director', icon: '👩‍⚕️', bio: 'Leading the team of 500+ expert doctors' },
    { name: 'Anjali Verma', role: 'Head of Operations', icon: '👩‍💼', bio: 'Ensuring seamless healthcare delivery' }
  ];

  return (
    <div className={styles.aboutPage}>
      {/* Hero Section */}
      <div className={styles.hero}>
        <h1>About Jeeva Health</h1>
        <p>Transforming healthcare delivery with technology and compassion</p>
      </div>

      {/* Mission Section */}
      <div className={styles.missionSection}>
        <div className={styles.missionCard}>
          <div className={styles.missionIcon}>🎯</div>
          <h3>Our Mission</h3>
          <p>To make quality healthcare accessible, affordable, and convenient for every Indian family through innovative technology and compassionate care.</p>
        </div>
        <div className={styles.missionCard}>
          <div className={styles.missionIcon}>👁️</div>
          <h3>Our Vision</h3>
          <p>A healthier India where everyone has access to world-class medical care, regardless of their location or financial status.</p>
        </div>
        <div className={styles.missionCard}>
          <div className={styles.missionIcon}>💎</div>
          <h3>Our Values</h3>
          <p>Integrity, Innovation, Empathy, Excellence – these core values guide everything we do at Jeeva Health.</p>
        </div>
      </div>

      {/* Stats Section */}
      <div className={styles.statsSection}>
        <div className={styles.statItem}>
          <span className={styles.statNumber}>500+</span>
          <span className={styles.statLabel}>Expert Doctors</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statNumber}>50,000+</span>
          <span className={styles.statLabel}>Happy Patients</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statNumber}>98%</span>
          <span className={styles.statLabel}>Satisfaction Rate</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statNumber}>15+</span>
          <span className={styles.statLabel}>Cities Served</span>
        </div>
      </div>

      {/* Journey Timeline */}
      <div className={styles.timelineSection}>
        <h2>Our Journey</h2>
        <div className={styles.timeline}>
          {milestones.map((item, idx) => (
            <div key={idx} className={styles.timelineItem}>
              <div className={styles.timelineYear}>{item.year}</div>
              <div className={styles.timelineContent}>
                <h4>{item.event}</h4>
                <p>{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Team Section */}
      <div className={styles.teamSection}>
        <h2>Meet Our Leadership Team</h2>
        <div className={styles.teamGrid}>
          {team.map((member, idx) => (
            <div key={idx} className={styles.teamCard}>
              <div className={styles.teamIcon}>{member.icon}</div>
              <h4>{member.name}</h4>
              <p className={styles.teamRole}>{member.role}</p>
              <p className={styles.teamBio}>{member.bio}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Testimonials */}
      <div className={styles.testimonials}>
        <h2>What Our Patients Say</h2>
        <div className={styles.testimonialGrid}>
          <div className={styles.testimonialCard}>
            <div className={styles.quoteIcon}>"</div>
            <p>The best healthcare experience I've ever had. The doctors are professional and the platform is easy to use.</p>
            <div className={styles.patientInfo}>
              <strong>- Rajesh Kumar</strong>
              <span>⭐ 5.0</span>
            </div>
          </div>
          <div className={styles.testimonialCard}>
            <div className={styles.quoteIcon}>"</div>
            <p>Quick response during emergency. They saved my father's life. Forever grateful to Jeeva Health.</p>
            <div className={styles.patientInfo}>
              <strong>- Priya Singh</strong>
              <span>⭐ 5.0</span>
            </div>
          </div>
          <div className={styles.testimonialCard}>
            <div className={styles.quoteIcon}>"</div>
            <p>Affordable and quality healthcare at home. Highly recommended for senior citizens.</p>
            <div className={styles.patientInfo}>
              <strong>- Anil Kapoor</strong>
              <span>⭐ 4.9</span>
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className={styles.ctaSection}>
        <h3>Ready to experience quality healthcare?</h3>
        <p>Join thousands of satisfied patients who trust Jeeva Health</p>
        <Link to="/signup" className={styles.ctaBtn}>Get Started →</Link>
      </div>
    </div>
  );
};

export default About;