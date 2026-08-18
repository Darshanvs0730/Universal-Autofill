import React from 'react';
import './footer.css';

const Footer = () => {
  return (
    <footer className="footer-editorial">
      <div className="footer-grid">
        <div className="footer-col">
          <div className="footer-brand">Autofill</div>
        </div>
        <div className="footer-col">
          <h4>Platform</h4>
          <ul className="footer-links">
            <li><a href="#">Product</a></li>
            <li><a href="#">Security</a></li>
            <li><a href="#">Integrations</a></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Company</h4>
          <ul className="footer-links">
            <li><a href="#">About</a></li>
            <li><a href="#">Careers</a></li>
            <li><a href="#">Contact</a></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Resources</h4>
          <ul className="footer-links">
            <li><a href="#">Documentation</a></li>
            <li><a href="#">Changelog</a></li>
            <li><a href="#">Support</a></li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} Universal Autofill Inc. All rights reserved.</p>
        <p>Crafted for the modern web.</p>
      </div>
    </footer>
  );
};

export default Footer;
