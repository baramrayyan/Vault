import React, { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { FinanceProvider, useFinance } from './context/FinanceContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Dashboard from './components/Dashboard';
import TransactionForm from './components/TransactionForm';
import TransactionList from './components/TransactionList';
import Savings from './components/Savings';
import DebtManager from './components/DebtManager';
import SideAccounts from './components/SideAccounts';
import Settings from './components/Settings';
import TabBar from './components/TabBar';
import Header from './components/Header';
import More from './components/More';
import Stats from './components/Stats';
import CurrencyConverter from './components/CurrencyConverter';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import Landing from './components/Landing';
import Login from './components/Login';
import Register from './components/Register';
import WalletSync from './components/WalletSync';

const ProtectedRoute = ({ children }) => {
  const { currentUser, logout } = useAuth();
  if (!currentUser) return <Navigate to="/welcome" />;
  
  if (!currentUser.emailVerified && currentUser.email !== 'demo@finvault.com') {
    return (
      <div className="fv-boot">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Vault logo" />
        <h2>Verify your email</h2>
        <p>We sent a verification link to <strong>{currentUser.email}</strong>. Open it to continue.</p>
        <button onClick={logout} className="fv-ghost-btn">
          Sign out
        </button>
      </div>
    );
  }
  
  return (
    <FinanceProvider>
      {children}
    </FinanceProvider>
  );
};

function AppContent() {
  const { loading } = useFinance();
  const location = useLocation();
  const isAddPage = location.pathname === '/add' || location.pathname.startsWith('/add/');

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  if (loading) {
    return (
      <div className="fv-boot">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="Vault logo" />
        <div className="fv-spinner" />
        <p>Loading Vault…</p>
      </div>
    );
  }

  return (
    <div className={`app-container ${isAddPage ? 'is-add-page' : ''}`}>
      {!isAddPage && <Header />}
      
      <main className={`main-content ${isAddPage ? 'is-add-page' : ''}`}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/add" element={<TransactionForm />} />
          <Route path="/history" element={<TransactionList />} />
          <Route path="/savings" element={<Savings />} />
          <Route path="/debts" element={<DebtManager />} />
          <Route path="/side-accounts" element={<SideAccounts />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/more" element={<More />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/convert" element={<CurrencyConverter />} />
          <Route path="/wallet" element={<WalletSync />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
      
      {!isAddPage && <TabBar />}
      {!isAddPage && <PWAInstallPrompt />}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/welcome" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/*" element={
          <ProtectedRoute>
            <AppContent />
          </ProtectedRoute>
        } />
      </Routes>
    </AuthProvider>
  );
}

export default App;
