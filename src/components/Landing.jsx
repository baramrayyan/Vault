import React from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="landing-container">
      <main className="landing-main">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="FinVault Logo" className="landing-logo" />
        <h1 className="landing-title">Your money,<br />in one place.</h1>
        <p className="landing-subtitle">Track spending, savings, debts and side accounts on your iPhone.</p>
      </main>

      <div className="landing-actions">
        <button className="landing-btn primary" onClick={() => navigate('/register')}>Create account</button>
        <button className="landing-btn secondary" onClick={() => navigate('/login')}>Sign in</button>
        <button className="landing-btn text" onClick={() => navigate('/login')}>Use demo account</button>
      </div>
    </div>
  );
};

export default Landing;
