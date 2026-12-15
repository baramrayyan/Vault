import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { collection, getDocs, addDoc, doc, setDoc, deleteDoc, onSnapshot, query, where, runTransaction, serverTimestamp, deleteField } from 'firebase/firestore';
import { generateWalletCode, parseWalletAmount, matchCardToAccount, resolveWalletCategory, localDateTime } from '../lib/walletSync';
import { useAuth } from './AuthContext';
import { db } from '../firebase';

const FinanceContext = createContext();
export const useFinance = () => useContext(FinanceContext);

const DEFAULT_CATEGORIES = {
  income: ['Salary', 'Freelance', 'Investments', 'Gift', 'Other'],
  expense: ['Rent', 'Groceries', 'Utilities', 'Transportation', 'Entertainment', 'Shopping', 'Other']
};

export const FinanceProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [debts, setDebts] = useState([]);
  const [sideAccounts, setSideAccounts] = useState([]);
  const [sideAccountTxs, setSideAccountTxs] = useState([]);
  const [sideAccountsOrder, setSideAccountsOrder] = useState(() => {
    try {
      const saved = localStorage.getItem('finvault_side_accounts_order');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // 'YYYY-MM' or 'all'
  const [confirmConfig, setConfirmConfig] = useState(null);

  // Settings & Customization
  const [savingsGoal, setSavingsGoal] = useState(0);
  const [theme, setTheme] = useState('dark');
  const [currency, setCurrency] = useState('JOD');
  const [monthlyBudget, setMonthlyBudget] = useState(0);
  const [tabOrder, setTabOrder] = useState(['dashboard', 'add', 'history', 'savings']);
  const [dashboardActions, setDashboardActions] = useState(['add', 'savings', 'convert']);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [avatar, setAvatar] = useState(null);
  const [excludedFromAvg, setExcludedFromAvg] = useState([]);
  const [dashboardLayout, setDashboardLayout] = useState([
    { id: 'balance', visible: true, label: 'Remaining Balance' },
    { id: 'stats', visible: true, label: 'Income & Expense Stats' },
    { id: 'summary', visible: true, label: 'Monthly Summary Bar' },
    { id: 'insight-daily', visible: true, label: 'Insight: Avg Daily Spend' },
    { id: 'insight-tx', visible: true, label: 'Insight: Transactions Count' },
    { id: 'breakdown', visible: true, label: 'Expense Breakdown' },
    { id: 'debts', visible: true, label: 'Urgent Debts' }
  ]);
  const [walletCode, setWalletCode] = useState(null);
  const [widgetCode, setWidgetCode] = useState(null);
  const [walletLog, setWalletLog] = useState([]); // most recent auto-logged taps (this session)
  const [walletError, setWalletError] = useState(null);
  const [features, setFeatures] = useState({
    savings: true,
    debts: true,
    accounts: true
  });

  useEffect(() => {
    // Apply theme to body
    if (theme === 'light') {
      document.body.classList.add('light-theme');
    } else {
      document.body.classList.remove('light-theme');
    }
  }, [theme]);

  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let unsubTransactions, unsubDebts, unsubSettings, unsubBusiness, unsubBusinesses;
    let timeoutId;
    let isMounted = true;

    const setupListeners = () => {
      setLoading(true);
      try {
        if (!currentUser) {
          setTransactions([]);
          setDebts([]);
          setSideAccounts([]);
          setSideAccountTxs([]);
          setLoading(false);
          return;
        }
        if (db.app.options.apiKey === "YOUR_API_KEY") {
          console.warn("Using mock data.");
          setLoading(false);
          return;
        }

        let loaded = { tx: false, debts: false, busTxs: false, bus: false, settings: false };
        const checkDone = (key) => {
          if (!isMounted) return;
          loaded[key] = true;
          if (Object.values(loaded).every(v => v)) {
            setLoading(false);
            clearTimeout(timeoutId);
          }
        };

        unsubTransactions = onSnapshot(query(collection(db, "transactions"), where("uid", "==", currentUser.uid)), (snapshot) => {
          const transData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setTransactions(transData.sort((a, b) => new Date(b.date) - new Date(a.date)));
          checkDone('tx');
        });

        unsubDebts = onSnapshot(query(collection(db, "debts"), where("uid", "==", currentUser.uid)), (snapshot) => {
          const debtData = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setDebts(debtData);
          checkDone('debts');
        });

        unsubBusiness = onSnapshot(query(collection(db, "sideAccount_transactions"), where("uid", "==", currentUser.uid)), (snapshot) => {
          const bt = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setSideAccountTxs(bt.sort((a, b) => new Date(b.date) - new Date(a.date)));
          checkDone('busTxs');
        });

        unsubBusinesses = onSnapshot(query(collection(db, "sideAccounts"), where("uid", "==", currentUser.uid)), (snapshot) => {
          const bs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
          setSideAccounts(bs);
          checkDone('bus');
        });

        unsubSettings = onSnapshot(collection(db, `users/${currentUser.uid}/settings`), (snapshot) => {
          let hasCategories = false;
          snapshot.forEach((d) => {
            if (d.id === 'savings') setSavingsGoal(d.data().goal || 0);
            if (d.id === 'preferences') {
              setTheme(d.data().theme || 'dark');
              setCurrency(d.data().currency || 'JOD');
              setMonthlyBudget(Number(d.data().monthlyBudget) || 0);
              if (d.data().tabOrder) setTabOrder(d.data().tabOrder);
              if (d.data().dashboardActions) setDashboardActions(d.data().dashboardActions);
              if (d.data().features) setFeatures(d.data().features);
              if (d.data().dashboardLayout) setDashboardLayout(d.data().dashboardLayout);
              if (d.data().avatar !== undefined) setAvatar(d.data().avatar);
              if (d.data().excludedFromAvg) setExcludedFromAvg(d.data().excludedFromAvg);
              setWalletCode(d.data().walletCode || null);
              setWidgetCode(d.data().widgetCode || null);
              if (d.data().sideAccountsOrder) {
                setSideAccountsOrder(d.data().sideAccountsOrder);
                try {
                  localStorage.setItem('finvault_side_accounts_order', JSON.stringify(d.data().sideAccountsOrder));
                } catch (e) {}
              }
            }
            if (d.id === 'categories') {
              setCategories({
                income: d.data().income || DEFAULT_CATEGORIES.income,
                expense: d.data().expense || DEFAULT_CATEGORIES.expense
              });
              hasCategories = true;
            }
          });

          if (!hasCategories) setCategories(DEFAULT_CATEGORIES);
          checkDone('settings');
        });

        timeoutId = setTimeout(() => {
          if (isMounted) {
            console.warn("Loading taking too long. Retrying...");
            if (unsubTransactions) unsubTransactions();
            if (unsubDebts) unsubDebts();
            if (unsubSettings) unsubSettings();
            if (unsubBusiness) unsubBusiness();
            if (unsubBusinesses) unsubBusinesses();
            setRetryCount(prev => prev + 1);
          }
        }, 8000); // 8 seconds timeout

      } catch (e) {
        console.error("Firebase err:", e);
        setLoading(false);
      }
    };

    setupListeners();

    return () => {
      isMounted = false;
      clearTimeout(timeoutId);
      if (unsubTransactions) unsubTransactions();
      if (unsubDebts) unsubDebts();
      if (unsubSettings) unsubSettings();
      if (unsubBusiness) unsubBusiness();
      if (unsubBusinesses) unsubBusinesses();
    };
  }, [currentUser, retryCount]);

  const addTransaction = async (transaction) => {
    try {
      const txWithTimestamp = { ...transaction, dateAdded: Date.now(), uid: currentUser.uid };
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => [{ ...txWithTimestamp, id: Date.now().toString() }, ...prev]);
        return;
      }
      await addDoc(collection(db, "transactions"), txWithTimestamp);
    } catch (e) { console.error(e); }
  };

  const removeTransaction = async (id) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => prev.filter(t => t.id !== id));
        return;
      }
      await deleteDoc(doc(db, "transactions", id));
    } catch (e) { console.error(e); }
  }

  const updateTransaction = async (id, updatedData) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => prev.map(t => t.id === id ? { ...t, ...updatedData } : t));
        return;
      }
      await setDoc(doc(db, "transactions", id), updatedData, { merge: true });
    } catch (e) { console.error(e); }
  };

  const clearTransactions = async () => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => prev.filter(t => t.type === 'savings'));
        return;
      }
      const snapshot = await getDocs(query(collection(db, "transactions"), where("uid", "==", currentUser.uid)));
      snapshot.forEach(async (d) => {
        if (d.data().type !== 'savings') {
          await deleteDoc(doc(db, "transactions", d.id));
        }
      });
    } catch (e) { console.error(e); }
  };

  const clearSavingsHistory = async () => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => prev.filter(t => t.type !== 'savings'));
        return;
      }
      const snapshot = await getDocs(query(collection(db, "transactions"), where("uid", "==", currentUser.uid)));
      snapshot.forEach(async (d) => {
        if (d.data().type === 'savings') {
          await deleteDoc(doc(db, "transactions", d.id));
        }
      });
    } catch (e) { console.error(e); }
  };

  const completeSavingsGoal = async () => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setTransactions(prev => prev.filter(t => t.type !== 'savings'));
        setSavingsGoal(0);
        return;
      }

      await addDoc(collection(db, "completed_goals"), {
        uid: currentUser.uid,
        goalAmount: savingsGoal,
        dateReached: new Date().toISOString().split('T')[0]
      });

      await setDoc(doc(db, `users/${currentUser.uid}/settings`, "savings"), { goal: 0 }, { merge: true });

      const snapshot = await getDocs(query(collection(db, "transactions"), where("uid", "==", currentUser.uid)));
      snapshot.forEach(async (d) => {
        if (d.data().type === 'savings') {
          await deleteDoc(doc(db, "transactions", d.id));
        }
      });
    } catch (e) { console.error(e); }
  };

  const addDebt = async (debt) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setDebts(prev => [...prev, { ...debt, id: Date.now().toString() }]);
        return;
      }
      await addDoc(collection(db, "debts"), { ...debt, uid: currentUser.uid });
    } catch (e) { console.error(e); }
  };

  const removeDebt = async (id) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setDebts(prev => prev.filter(d => d.id !== id));
        return;
      }
      await deleteDoc(doc(db, "debts", id));
    } catch (e) { console.error(e); }
  };

  const clearDebtHistory = async () => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setDebts(prev => prev.filter(d => d.status !== 'settled'));
        return;
      }
      const snapshot = await getDocs(query(collection(db, "debts"), where("uid", "==", currentUser.uid)));
      snapshot.forEach(async (d) => {
        if (d.data().status === 'settled') {
          await deleteDoc(doc(db, "debts", d.id));
        }
      });
    } catch (e) { console.error(e); }
  };

  const settleDebt = async (id) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setDebts(prev => prev.map(d => d.id === id ? { ...d, status: 'settled' } : d));
        return;
      }
      await setDoc(doc(db, "debts", id), { status: 'settled' }, { merge: true });
    } catch (e) { console.error(e); }
  };

  const updateSettings = async (type, data) => {
    try {
      if (typeof type === 'object' && !data) {
        data = type;
        type = 'preferences';
      }
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        if (type === 'savings') setSavingsGoal(data.goal);
        if (type === 'preferences') {
          if (data.theme) setTheme(data.theme);
          if (data.currency) setCurrency(data.currency);
          if (data.monthlyBudget !== undefined) setMonthlyBudget(Number(data.monthlyBudget) || 0);
          if (data.tabOrder) setTabOrder(data.tabOrder);
          if (data.dashboardActions) setDashboardActions(data.dashboardActions);
          if (data.features) setFeatures(data.features);
          if (data.dashboardLayout) setDashboardLayout(data.dashboardLayout);
          if (data.avatar !== undefined) setAvatar(data.avatar);
          if (data.excludedFromAvg) setExcludedFromAvg(data.excludedFromAvg);
          if (data.sideAccountsOrder) setSideAccountsOrder(data.sideAccountsOrder);
        }
        if (type === 'categories') setCategories(data);
        return;
      }
      await setDoc(doc(db, `users/${currentUser.uid}/settings`, type), data, { merge: true });
    } catch (e) { console.error(e); }
  };

  const addSideAccountTx = async (tx) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccountTxs(prev => [{ ...tx, id: Date.now().toString() }, ...prev]);
        return;
      }
      await addDoc(collection(db, "sideAccount_transactions"), { ...tx, uid: currentUser.uid });
    } catch (e) { console.error(e); }
  };

  const removeSideAccountTx = async (id) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccountTxs(prev => prev.filter(t => t.id !== id));
        return;
      }
      await deleteDoc(doc(db, "sideAccount_transactions", id));
    } catch (e) { console.error(e); }
  }

  const updateSideAccountTx = async (id, updatedData) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccountTxs(prev => prev.map(t => t.id === id ? { ...t, ...updatedData } : t));
        return;
      }
      await setDoc(doc(db, "sideAccount_transactions", id), updatedData, { merge: true });
    } catch (e) { console.error(e); }
  };

  const clearSideAccountTxs = async (accountId) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccountTxs(prev => prev.filter(t => t.accountId !== accountId));
        return;
      }
      const snapshot = await getDocs(query(collection(db, "sideAccount_transactions"), where("uid", "==", currentUser.uid)));
      snapshot.forEach(async (d) => {
        if (d.data().accountId === accountId) {
          await deleteDoc(doc(db, "sideAccount_transactions", d.id));
        }
      });
    } catch (e) { console.error(e); }
  };

  const reorderSideAccounts = async (newOrderedAccountsOrIds) => {
    try {
      const ids = Array.isArray(newOrderedAccountsOrIds)
        ? newOrderedAccountsOrIds.map(item => (typeof item === 'object' && item?.id ? item.id : item))
        : [];
      setSideAccountsOrder(ids);
      try {
        localStorage.setItem('finvault_side_accounts_order', JSON.stringify(ids));
      } catch (e) {}

      if (db.app.options.apiKey === "YOUR_API_KEY") {
        return;
      }
      await setDoc(doc(db, `users/${currentUser.uid}/settings`, 'preferences'), { sideAccountsOrder: ids }, { merge: true });
    } catch (e) { console.error("Error reordering side accounts:", e); }
  };

  const orderedSideAccounts = useMemo(() => {
    if (!sideAccounts || sideAccounts.length === 0) return [];
    if (!sideAccountsOrder || sideAccountsOrder.length === 0) return sideAccounts;
    const orderMap = new Map(sideAccountsOrder.map((id, index) => [id, index]));
    return [...sideAccounts].sort((a, b) => {
      const idxA = orderMap.has(a.id) ? orderMap.get(a.id) : 999999;
      const idxB = orderMap.has(b.id) ? orderMap.get(b.id) : 999999;
      return idxA - idxB;
    });
  }, [sideAccounts, sideAccountsOrder]);

  const addSideAccount = async (account) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        const newId = Date.now().toString();
        setSideAccounts(prev => [{ ...account, id: newId }, ...prev]);
        setSideAccountsOrder(prev => [newId, ...prev]);
        return;
      }
      const docRef = await addDoc(collection(db, "sideAccounts"), { ...account, uid: currentUser.uid });
      setSideAccountsOrder(prev => [docRef.id, ...prev]);
    } catch (e) { console.error(e); }
  };

  const removeSideAccount = async (id) => {
    try {
      setSideAccountsOrder(prev => prev.filter(aId => aId !== id));
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccounts(prev => prev.filter(b => b.id !== id));
        setSideAccountTxs(prev => prev.filter(t => t.accountId !== id));
        return;
      }
      await deleteDoc(doc(db, "sideAccounts", id));
    } catch (e) { console.error(e); }
  };

  const updateSideAccount = async (id, updatedData) => {
    try {
      if (db.app.options.apiKey === "YOUR_API_KEY") {
        setSideAccounts(prev => prev.map(a => a.id === id ? { ...a, ...updatedData } : a));
        return;
      }
      await setDoc(doc(db, "sideAccounts", id), updatedData, { merge: true });
    } catch (e) { console.error(e); }
  };


  // ---------- Wallet sync (Apple Pay taps from the iOS Shortcut) ----------
  const latestRef = useRef({ transactions: [], sideAccountTxs: [], sideAccounts: [], categories: DEFAULT_CATEGORIES });
  latestRef.current = { transactions, sideAccountTxs, sideAccounts, categories };

  useEffect(() => {
    if (!currentUser || !walletCode) return;
    const itemsCol = collection(db, 'walletInbox', walletCode, 'items');
    const inFlight = new Set();
    const unsub = onSnapshot(itemsCol, (snap) => {
      setWalletError(null);
      snap.docs.forEach(async (itemDoc) => {
        if (inFlight.has(itemDoc.id)) return;
        inFlight.add(itemDoc.id);
        const data = itemDoc.data();
        const { transactions: txs, sideAccountTxs: stxs, sideAccounts: accts, categories: cats } = latestRef.current;
        const amount = parseWalletAmount(data.amount);
        const merchant = (data.merchant || 'Card payment').toString().trim().slice(0, 120) || 'Card payment';
        const isIncome = (data.type || '').toString().toLowerCase().startsWith('inc');
        const type = isIncome ? 'income' : 'expense';
        const account = matchCardToAccount(data.card, accts);
        const pool = account ? stxs.filter(t => t.accountId === account.id) : txs;
        const prev = pool
          .filter(t => (t.reason || '').trim().toLowerCase() === merchant.toLowerCase() && t.type === type)
          .sort((a, b) => {
            const dateA = new Date(a.date || a.dateAdded || 0).getTime() || 0;
            const dateB = new Date(b.date || b.dateAdded || 0).getTime() || 0;
            return dateB - dateA;
          })[0];
        const category = resolveWalletCategory(data.category, prev?.category, cats?.[type] || DEFAULT_CATEGORIES[type]);
        try {
          await runTransaction(db, async (t) => {
            const fresh = await t.get(itemDoc.ref);
            if (!fresh.exists()) return;
            t.delete(itemDoc.ref);
            if (!Number.isFinite(amount) || amount <= 0) return; // unreadable amount: drop it
            const base = {
              type, amount, category, reason: merchant, date: localDateTime(),
              uid: currentUser.uid, source: 'wallet', card: (data.card || '').toString().slice(0, 80)
            };
            if (account) {
              t.set(doc(collection(db, 'sideAccount_transactions')), { ...base, accountId: account.id });
            } else {
              t.set(doc(collection(db, 'transactions')), { ...base, dateAdded: Date.now() });
            }
          });
          if (Number.isFinite(amount) && amount > 0) {
            setWalletLog(prevLog => [{ id: itemDoc.id, merchant, amount, type, accountName: account?.name || 'Main account', at: Date.now() }, ...prevLog].slice(0, 10));
          }
        } catch (e) {
          console.error('Wallet sync failed for item', itemDoc.id, e);
        } finally {
          inFlight.delete(itemDoc.id);
        }
      });
    }, (err) => {
      console.error('Wallet inbox listener error:', err);
      setWalletError(err.code === 'permission-denied'
        ? 'Firebase blocked Wallet sync. Add the Wallet sync rules in your Firebase console (see below).'
        : 'Wallet sync is offline right now.');
    });
    return () => unsub();
  }, [currentUser, walletCode]);

  // Creates (or replaces) the private wallet code. Caller must re-verify the password first.
  const createWalletCode = async () => {
    const code = generateWalletCode();
    await setDoc(doc(db, 'walletInbox', code), { uid: currentUser.uid, createdAt: serverTimestamp() });
    const old = walletCode;
    await setDoc(doc(db, `users/${currentUser.uid}/settings`, 'preferences'), { walletCode: code }, { merge: true });
    setWalletCode(code);
    if (old) {
      try { await deleteDoc(doc(db, 'walletInbox', old)); } catch (e) { console.warn('Could not remove old wallet code', e); }
    }
    return code;
  };

  const disableWalletSync = async () => {
    const old = walletCode;
    await setDoc(doc(db, `users/${currentUser.uid}/settings`, 'preferences'), { walletCode: deleteField() }, { merge: true });
    setWalletCode(null);
    if (old) {
      try { await deleteDoc(doc(db, 'walletInbox', old)); } catch (e) { console.warn('Could not remove wallet code', e); }
    }
  };

  const createWidgetApi = async () => {
    if (!currentUser) throw new Error('Sign in before creating a widget API link.');
    const code = generateWalletCode();
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const initialData = {
      name: currentUser.displayName || 'My Vault', currency: currency.split(' ').pop(), month,
      income: 0, expense: 0, savings: 0, remaining: 0, savingsGoal: Number(savingsGoal) || 0,
      monthlyBudget: Number(monthlyBudget) || 0, recentTransactions: [], updatedAt: Date.now()
    };
    await setDoc(doc(db, 'widgetApi', currentUser.uid, 'tokens', code), { payload: JSON.stringify(initialData) });
    await setDoc(doc(db, `users/${currentUser.uid}/settings`, 'preferences'), { widgetCode: code }, { merge: true });
    setWidgetCode(code);
  };

  const disableWidgetApi = async () => {
    if (!currentUser || !widgetCode) return;
    await deleteDoc(doc(db, 'widgetApi', currentUser.uid, 'tokens', widgetCode));
    await setDoc(doc(db, `users/${currentUser.uid}/settings`, 'preferences'), { widgetCode: deleteField() }, { merge: true });
    setWidgetCode(null);
  };

  // Calculations
  const monthlyTransactions = transactions.filter(t =>
    selectedMonth === 'all' || String(t.date || '').slice(0, 7) === selectedMonth
  );

  const income = monthlyTransactions.filter(t => t.type === 'income').reduce((acc, curr) => acc + Number(curr.amount), 0);
  const expense = monthlyTransactions.filter(t => t.type === 'expense').reduce((acc, curr) => acc + Number(curr.amount), 0);
  const savingsThisMonth = monthlyTransactions.filter(t => t.type === 'savings').reduce((acc, curr) => acc + Number(curr.amount), 0);

  // Total overall savings progress
  const savingsAdded = transactions.filter(t => t.type === 'savings').reduce((acc, curr) => acc + Number(curr.amount), 0);

  // Monthly balance
  const remaining = income - expense - savingsThisMonth;

  // Keep the read-only Scriptable snapshot current as transactions and profile settings change.
  useEffect(() => {
    if (!currentUser || !widgetCode || db.app.options.apiKey === 'YOUR_API_KEY') return;
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthTransactions = transactions.filter(t => String(t.date || '').slice(0, 7) === month);
    const incomeTotal = monthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const expenseTotal = monthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const savings = monthTransactions.filter(t => t.type === 'savings').reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const accountNames = Object.fromEntries(sideAccounts.map(account => [account.id, account.name]));
    const recentTransactions = [
      ...transactions.map(t => ({ ...t, accountName: 'Main account' })),
      ...sideAccountTxs.map(t => ({ ...t, accountName: accountNames[t.accountId] || 'Side account' }))
    ]
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
      .slice(0, 5)
      .map(t => ({ reason: t.reason || t.category || 'Transaction', category: t.category || 'General', type: t.type, amount: Number(t.amount) || 0, date: t.date || '', accountName: t.accountName }));
    const payload = {
      name: currentUser.displayName || 'My Vault', currency: currency.split(' ').pop(), month,
      income: incomeTotal, expense: expenseTotal, savings,
      remaining: incomeTotal - expenseTotal - savings,
      savingsGoal: Number(savingsGoal) || 0, savingsAdded: Number(savingsAdded) || 0,
      monthlyBudget: Number(monthlyBudget) || 0, recentTransactions, updatedAt: Date.now()
    };
    setDoc(doc(db, 'widgetApi', currentUser.uid, 'tokens', widgetCode), { payload: JSON.stringify(payload) }, { merge: true })
      .catch(error => console.warn('Widget API snapshot update failed:', error));
  }, [currentUser?.uid, currentUser?.displayName, widgetCode, transactions, sideAccountTxs, sideAccounts, currency, savingsGoal, savingsAdded, monthlyBudget]);

  // Formatting helper
  const formatCurrency = (amount) => {
    const rawCurrency = currency.split(' ').pop(); // Extract code if it has flag
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: rawCurrency
    }).format(amount);
  };

  const getCurrencySymbol = () => {
    const rawCurrency = currency.split(' ').pop();
    if (rawCurrency === 'JOD') return 'JOD';
    try {
      const parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: rawCurrency }).formatToParts(0);
      return parts.find(p => p.type === 'currency')?.value || rawCurrency;
    } catch (e) {
      return rawCurrency;
    }
  };

  const formatDateToRelative = (dateString) => {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    // Reset times to start of day for accurate full day counting if needed, but let's just use exact diff
    const diff = Math.abs(date.getTime() - now.getTime());
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / 1000 / 60) % 60);

    let str = '';
    if (days > 0) str += `${days}d `;
    if (hours > 0) str += `${hours}h `;
    if (minutes > 0) str += `${minutes}m `;
    if (str === '') str = 'Just now';

    return date > now ? `in ${str.trim()}` : `${str.trim()} ago`;
  };

  const confirmAction = (message) => {
    return new Promise((resolve) => {
      setConfirmConfig({
        message,
        onConfirm: () => {
          setConfirmConfig(null);
          resolve(true);
        },
        onCancel: () => {
          setConfirmConfig(null);
          resolve(false);
        }
      });
    });
  };

  return (
    <FinanceContext.Provider value={{
      transactions, monthlyTransactions, debts, sideAccounts: orderedSideAccounts, sideAccountsOrder, reorderSideAccounts, sideAccountTxs, loading, savingsGoal, income, expense, remaining, savingsAdded,
      theme, currency, monthlyBudget, categories, selectedMonth, setSelectedMonth, tabOrder, dashboardActions, features, dashboardLayout, avatar, excludedFromAvg,
      addTransaction, removeTransaction, updateTransaction, clearTransactions, clearSavingsHistory, completeSavingsGoal, addDebt, removeDebt, settleDebt, clearDebtHistory, addSideAccountTx, removeSideAccountTx, updateSideAccountTx, clearSideAccountTxs, addSideAccount, removeSideAccount, updateSideAccount, updateSettings, formatCurrency, getCurrencySymbol, formatDateToRelative, confirmAction,
      walletCode, walletLog, walletError, createWalletCode, disableWalletSync,
      widgetCode, createWidgetApi, disableWidgetApi
    }}>
      {children}
      {confirmConfig && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="glass-panel" style={{ width: '100%', maxWidth: '350px', background: 'var(--bg-secondary)', padding: '24px', borderRadius: '16px', boxShadow: '0 8px 32px rgba(0,0,0,0.3)', animation: 'fadeIn 0.2s ease-out' }}>
            <h3 style={{ margin: '0 0 12px 0' }}>Confirm Action</h3>
            <p style={{ margin: '0 0 24px 0', color: 'var(--text-secondary)', lineHeight: '1.5', fontSize: '15px' }}>{confirmConfig.message}</p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button onClick={confirmConfig.onCancel} style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid var(--text-secondary)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontWeight: 'bold' }}>Cancel</button>
              <button onClick={confirmConfig.onConfirm} style={{ padding: '10px 16px', borderRadius: '8px', border: 'none', background: 'var(--accent-red)', color: '#fff', cursor: 'pointer', fontWeight: 'bold' }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </FinanceContext.Provider>
  );
};
