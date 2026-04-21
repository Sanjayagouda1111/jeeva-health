import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import styles from './Landingpage.module.css';

const Landingpage = () => {
  const navigate = useNavigate();
  const { login, signup } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSignupModal, setShowSignupModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupData, setSignupData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    role: 'patient'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState('home');

  // REMOVED the auto-redirect useEffect - now landing page always shows first
  // Users must click login button to go to dashboards

  // Handle scroll to section
  useEffect(() => {
    const handleScroll = () => {
      const sections = ['home', 'services', 'emergency', 'about', 'contact'];
      const scrollPosition = window.scrollY + 100;
      
      for (const section of sections) {
        const element = document.getElementById(section);
        if (element) {
          const offsetTop = element.offsetTop;
          const offsetHeight = element.offsetHeight;
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(section);
            break;
          }
        }
      }
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (sectionId) => {
    const section = document.getElementById(sectionId);
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
      setActiveSection(sectionId);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await login(loginEmail, loginPassword);
      if (user.role === 'admin') navigate('/admin-dashboard');
      else if (user.role === 'doctor') navigate('/doctor-dashboard');
      else navigate('/patient-dashboard');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (signupData.password !== signupData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    
    setLoading(true);
    setError('');
    try {
      await signup({
        name: signupData.name,
        email: signupData.email,
        password: signupData.password,
        phone: signupData.phone,
        role: signupData.role
      });
      navigate('/patient-dashboard');
    } catch (err) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = (email, password) => {
    setLoginEmail(email);
    setLoginPassword(password);
    setShowLoginModal(true);
  };

  // Clear localStorage helper (for testing)
  const clearStorage = () => {
    localStorage.clear();
    window.location.reload();
  };

  return (
    <div className={styles.landingPage}>
      {/* Navigation */}
      <nav className={styles.navbar}>
        <div className={styles.navContainer}>
          <div className={styles.logo} onClick={() => scrollToSection('home')}>
            <span className={styles.logoIcon}>🏥</span>
            <span className={styles.logoText}>Jeeva Health</span>
          </div>
          
          <div className={styles.navLinks}>
            <button className={activeSection === 'home' ? styles.active : ''} onClick={() => scrollToSection('home')}>Home</button>
            <button className={activeSection === 'services' ? styles.active : ''} onClick={() => scrollToSection('services')}>Services</button>
            <button className={activeSection === 'emergency' ? styles.active : ''} onClick={() => scrollToSection('emergency')}>Emergency</button>
            <button className={activeSection === 'about' ? styles.active : ''} onClick={() => scrollToSection('about')}>About</button>
            <button className={activeSection === 'contact' ? styles.active : ''} onClick={() => scrollToSection('contact')}>Contact</button>
          </div>
          
          <div className={styles.navButtons}>
            <button className={styles.loginBtn} onClick={() => setShowLoginModal(true)}>Login</button>
            <button className={styles.signupBtn} onClick={() => setShowSignupModal(true)}>Sign Up</button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="home" className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.heroText}>
            <div className={styles.heroBadge}>🏥 Premium Healthcare at Your Doorstep</div>
            <h1>Your Health, <span className={styles.gradientText}>Our Priority</span></h1>
            <p>Get quality healthcare services at your doorstep. Connect with experienced doctors, book home visits, and track your health journey with Jeeva Health.</p>
            
            <div className={styles.heroStats}>
              <div className={styles.stat}>
                <div className={styles.statNumber}>500+</div>
                <div className={styles.statLabel}>Happy Patients</div>
              </div>
              <div className={styles.stat}>
                <div className={styles.statNumber}>50+</div>
                <div className={styles.statLabel}>Expert Doctors</div>
              </div>
              <div className={styles.stat}>
                <div className={styles.statNumber}>24/7</div>
                <div className={styles.statLabel}>Emergency Support</div>
              </div>
            </div>
            
            <div className={styles.heroButtons}>
              <button className={styles.primaryBtn} onClick={() => setShowSignupModal(true)}>
                Get Started →
              </button>
              <button className={styles.secondaryBtn} onClick={() => scrollToSection('services')}>
                Learn More
              </button>
            </div>
          </div>
          
          <div className={styles.heroImage}>
            <div className={styles.imageWrapper}>
              <div className={styles.floatingCard1}>
                <span>👨‍⚕️</span> 24/7 Support
              </div>
              <div className={styles.floatingCard2}>
                <span>📍</span> Live Tracking
              </div>
              <div className={styles.floatingCard3}>
                <span>💰</span> Easy Payment
              </div>
              <div className={styles.mainImage}>
                <div className={styles.doctorImage}>👨‍⚕️</div>
                <div className={styles.patientImage}>👤</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className={styles.services}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionBadge}>What We Offer</span>
            <h2>Our Premium Services</h2>
            <p>We provide comprehensive healthcare services to ensure you and your family stay healthy</p>
          </div>
          
          <div className={styles.servicesGrid}>
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>🏠</div>
              <h3>Home Visit</h3>
              <p>Qualified doctors visit you at home for consultation and treatment</p>
            </div>
            
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>📍</div>
              <h3>Live Tracking</h3>
              <p>Track your doctor's location in real-time when they're on the way</p>
            </div>
            
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>🚨</div>
              <h3>Emergency Services</h3>
              <p>24/7 emergency response with nearest doctor dispatch</p>
            </div>
            
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>💊</div>
              <h3>Medicine Delivery</h3>
              <p>Prescribed medicines delivered to your doorstep</p>
            </div>
            
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>📋</div>
              <h3>Digital Records</h3>
              <p>Secure access to your medical history and reports</p>
            </div>
            
            <div className={styles.serviceCard}>
              <div className={styles.serviceIcon}>💳</div>
              <h3>Easy Payment</h3>
              <p>Multiple payment options including UPI, cards, and net banking</p>
            </div>
          </div>
        </div>
      </section>

      {/* Emergency Section */}
      <section id="emergency" className={styles.emergency}>
        <div className={styles.container}>
          <div className={styles.emergencyContent}>
            <div className={styles.emergencyText}>
              <div className={styles.emergencyBadge}>🚨 24/7 Emergency</div>
              <h2>Medical Emergency? <span>We're Here to Help</span></h2>
              <p>In case of medical emergency, call our emergency helpline or use our SOS feature to get immediate assistance from nearby doctors.</p>
              
              <div className={styles.emergencyFeatures}>
                <div className={styles.feature}>
                  <span>⚡</span>
                  <div>
                    <strong>5-Minute Response</strong>
                    <p>Guaranteed rapid response time</p>
                  </div>
                </div>
                <div className={styles.feature}>
                  <span>🚑</span>
                  <div>
                    <strong>Ambulance Service</strong>
                    <p>Professional ambulance with paramedics</p>
                  </div>
                </div>
                <div className={styles.feature}>
                  <span>📍</span>
                  <div>
                    <strong>Live Location</strong>
                    <p>Track emergency response in real-time</p>
                  </div>
                </div>
              </div>
              
              <div className={styles.emergencyContact}>
                <div className={styles.contactNumber}>
                  <span>📞</span>
                  <div>
                    <small>Emergency Helpline</small>
                    <strong>+91-XXX-XXXXXX</strong>
                  </div>
                </div>
                <button className={styles.sosBtn}>SOS Emergency</button>
              </div>
            </div>
            
            <div className={styles.emergencyImage}>
              <div className={styles.emergencyAnimation}>
                <div className={styles.pulseRing}></div>
                <div className={styles.emergencyIcon}>🚨</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className={styles.about}>
        <div className={styles.container}>
          <div className={styles.aboutContent}>
            <div className={styles.aboutText}>
              <span className={styles.aboutBadge}>About Us</span>
              <h2>Revolutionizing Healthcare Delivery</h2>
              <p>Jeeva Health is a pioneering healthcare platform that brings quality medical care to your doorstep. We connect patients with experienced doctors for home visits, emergency services, and teleconsultation.</p>
              
              <div className={styles.missionVision}>
                <div className={styles.mission}>
                  <h4>🎯 Our Mission</h4>
                  <p>To make quality healthcare accessible, affordable, and convenient for everyone</p>
                </div>
                <div className={styles.vision}>
                  <h4>👁️ Our Vision</h4>
                  <p>To become India's most trusted healthcare delivery platform</p>
                </div>
              </div>
            </div>
            
            <div className={styles.aboutStats}>
              <div className={styles.statBox}>
                <div className={styles.statNumber}>10k+</div>
                <div className={styles.statLabel}>Happy Patients</div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statNumber}>100+</div>
                <div className={styles.statLabel}>Expert Doctors</div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statNumber}>98%</div>
                <div className={styles.statLabel}>Satisfaction Rate</div>
              </div>
              <div className={styles.statBox}>
                <div className={styles.statNumber}>24/7</div>
                <div className={styles.statLabel}>Support</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className={styles.contact}>
        <div className={styles.container}>
          <div className={styles.sectionHeader}>
            <span className={styles.sectionBadge}>Get In Touch</span>
            <h2>Contact Us</h2>
            <p>Have questions? We'd love to hear from you</p>
          </div>
          
          <div className={styles.contactGrid}>
            <div className={styles.contactInfo}>
              <div className={styles.infoCard}>
                <span>📍</span>
                <div>
                  <h4>Visit Us</h4>
                  <p>Bangalore, India</p>
                </div>
              </div>
              <div className={styles.infoCard}>
                <span>📞</span>
                <div>
                  <h4>Call Us</h4>
                  <p>+91-XXX-XXXXXX</p>
                </div>
              </div>
              <div className={styles.infoCard}>
                <span>✉️</span>
                <div>
                  <h4>Email Us</h4>
                  <p>support@jeevahealth.com</p>
                </div>
              </div>
              <div className={styles.infoCard}>
                <span>⏰</span>
                <div>
                  <h4>Working Hours</h4>
                  <p>24/7 Emergency Services Available</p>
                </div>
              </div>
            </div>
            
            <div className={styles.contactForm}>
              <input type="text" placeholder="Your Name" />
              <input type="email" placeholder="Your Email" />
              <input type="text" placeholder="Subject" />
              <textarea rows="4" placeholder="Your Message"></textarea>
              <button className={styles.sendBtn}>Send Message →</button>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className={styles.cta}>
        <div className={styles.container}>
          <div className={styles.ctaContent}>
            <h2>Ready to Experience Better Healthcare?</h2>
            <p>Join thousands of satisfied patients who trust Jeeva Health for their medical needs</p>
            <button className={styles.ctaBtn} onClick={() => setShowSignupModal(true)}>
              Get Started Today →
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className={styles.footer}>
        <div className={styles.container}>
          <div className={styles.footerContent}>
            <div className={styles.footerLogo}>
              <span>🏥</span>
              <span>Jeeva Health</span>
              <p>Quality healthcare at your doorstep</p>
            </div>
            
            <div className={styles.footerLinks}>
              <div>
                <h4>Quick Links</h4>
                <button onClick={() => scrollToSection('home')}>Home</button>
                <button onClick={() => scrollToSection('services')}>Services</button>
                <button onClick={() => scrollToSection('emergency')}>Emergency</button>
                <button onClick={() => scrollToSection('about')}>About</button>
                <button onClick={() => scrollToSection('contact')}>Contact</button>
              </div>
              
              <div>
                <h4>Services</h4>
                <button>Home Visit</button>
                <button>Emergency Care</button>
                <button>Medicine Delivery</button>
                <button>Health Checkup</button>
              </div>
              
              <div>
                <h4>Test Credentials</h4>
                <button onClick={() => quickLogin('admin@care.com', 'admin123')}>Admin Login</button>
                <button onClick={() => quickLogin('dr.meera@care.com', 'doc123')}>Doctor Login</button>
                <button onClick={() => quickLogin('rav@patient.com', 'rav123')}>Patient Login</button>
                <button onClick={clearStorage} style={{ background: '#ef4444', color: 'white' }}>Clear Storage & Reset</button>
              </div>
            </div>
          </div>
          
          <div className={styles.footerBottom}>
            <p>&copy; 2024 Jeeva Health. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Login Modal */}
      {showLoginModal && (
        <div className={styles.modalOverlay} onClick={() => setShowLoginModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Welcome Back!</h2>
              <button className={styles.closeModal} onClick={() => setShowLoginModal(false)}>✕</button>
            </div>
            <form onSubmit={handleLogin} className={styles.modalForm}>
              {error && <div className={styles.errorMsg}>{error}</div>}
              <div className={styles.formGroup}>
                <label>Email Address</label>
                <input 
                  type="email" 
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>Password</label>
                <input 
                  type="password" 
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>
              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </form>
            <div className={styles.modalFooter}>
              <p>Don't have an account? <button onClick={() => { setShowLoginModal(false); setShowSignupModal(true); }}>Sign Up</button></p>
            </div>
          </div>
        </div>
      )}

      {/* Signup Modal */}
      {showSignupModal && (
        <div className={styles.modalOverlay} onClick={() => setShowSignupModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Create Account</h2>
              <button className={styles.closeModal} onClick={() => setShowSignupModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSignup} className={styles.modalForm}>
              {error && <div className={styles.errorMsg}>{error}</div>}
              <div className={styles.formGroup}>
                <label>Full Name</label>
                <input 
                  type="text" 
                  value={signupData.name}
                  onChange={(e) => setSignupData({...signupData, name: e.target.value})}
                  placeholder="Enter your full name"
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>Email Address</label>
                <input 
                  type="email" 
                  value={signupData.email}
                  onChange={(e) => setSignupData({...signupData, email: e.target.value})}
                  placeholder="Enter your email"
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>Phone Number</label>
                <input 
                  type="tel" 
                  value={signupData.phone}
                  onChange={(e) => setSignupData({...signupData, phone: e.target.value})}
                  placeholder="Enter your phone number"
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>Role</label>
                <select value={signupData.role} onChange={(e) => setSignupData({...signupData, role: e.target.value})}>
                  <option value="patient">Patient</option>
                  <option value="doctor">Doctor</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label>Password</label>
                <input 
                  type="password" 
                  value={signupData.password}
                  onChange={(e) => setSignupData({...signupData, password: e.target.value})}
                  placeholder="Create a password"
                  required
                />
              </div>
              <div className={styles.formGroup}>
                <label>Confirm Password</label>
                <input 
                  type="password" 
                  value={signupData.confirmPassword}
                  onChange={(e) => setSignupData({...signupData, confirmPassword: e.target.value})}
                  placeholder="Confirm your password"
                  required
                />
              </div>
              <button type="submit" className={styles.submitBtn} disabled={loading}>
                {loading ? 'Creating Account...' : 'Sign Up'}
              </button>
            </form>
            <div className={styles.modalFooter}>
              <p>Already have an account? <button onClick={() => { setShowSignupModal(false); setShowLoginModal(true); }}>Login</button></p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Landingpage;