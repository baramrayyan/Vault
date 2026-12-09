import React from 'react';
import { NavLink } from 'react-router-dom';
import { Wallet, Home, PlusCircle, List, PiggyBank, Users, Briefcase, Settings, BarChart2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import './TabBar.css';

const TAB_CONFIG = {
  'dashboard': { path: '/', icon: Home, label: 'Dashboard' },
  'add': { path: '/add', icon: PlusCircle, label: 'Add' },
  'history': { path: '/history', icon: List, label: 'History' },
  'savings': { path: '/savings', icon: PiggyBank, label: 'Savings' },
  'stats': { path: '/stats', icon: BarChart2, label: 'Stats' },
  'debts': { path: '/debts', icon: Users, label: 'Debts' },
  'side-accounts': { path: '/side-accounts', icon: Briefcase, label: 'Accounts' },
  'convert': { path: '/convert', icon: ({size}) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>, label: 'Convert' },
  'wallet': { path: '/wallet', icon: Wallet, label: 'Wallet' },
  'settings': { path: '/settings', icon: Settings, label: 'Settings' }
};

const TabBar = () => {
  const { tabOrder, features } = useFinance();

  return (
    <nav className="tab-bar">
      <div className="tab-brand" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
        <span>FinVault</span>
      </div>
      {tabOrder.map(tabId => {
        if (tabId === 'settings' || tabId === 'more') return null;
        if (tabId === 'savings' && features?.savings === false) return null;
        if (tabId === 'debts' && features?.debts === false) return null;
        if (tabId === 'side-accounts' && features?.accounts === false) return null;
        if (tabId === 'convert' && features?.converter === false) return null;

        const config = TAB_CONFIG[tabId];
        if (!config) return null;
        const Icon = config.icon;
        return (
          <NavLink key={tabId} to={config.path} className={({isActive}) => isActive ? "tab-item active" : "tab-item"}>
            <Icon size={24} />
            <span>{config.label}</span>
          </NavLink>
        );
      })}
      
    </nav>
  );
};

export default TabBar;
