import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import { TrendingUp, TrendingDown, PiggyBank, AlertCircle, CheckCircle2, Plus, RefreshCw, ArrowDownLeft, ArrowUpRight, ChevronRight } from 'lucide-react';
import './Dashboard.css';
import './DashboardDebts.css';

const DEFAULT_LAYOUT = [
  { id: 'balance', visible: true, label: 'Remaining Balance' },
  { id: 'stats', visible: true, label: 'Income & Expense Stats' },
  { id: 'summary', visible: true, label: 'Monthly Summary Bar' },
  { id: 'insight-daily', visible: true, label: 'Insight: Avg Daily Spend' },
  { id: 'insight-tx', visible: true, label: 'Insight: Transactions Count' },
  { id: 'breakdown', visible: true, label: 'Expense Breakdown' },
  { id: 'debts', visible: true, label: 'Urgent Debts' }
];

const Dashboard = () => {
  const { income, expense, savingsGoal, remaining, debts, loading, formatCurrency, savingsAdded, settleDebt, formatDateToRelative, monthlyTransactions, features, selectedMonth, dashboardLayout, dashboardActions, monthlyBudget, excludedFromAvg } = useFinance();
  useAuth();

  const totalOwed = debts.filter(d => d.type === 'owe' && d.status !== 'settled').reduce((acc, curr) => acc + Number(curr.amount), 0);

  const expensesByCategory = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((acc, curr) => {
      acc[curr.category] = (acc[curr.category] || 0) + Number(curr.amount);
      return acc;
    }, {});

  const totalExpense = Object.values(expensesByCategory).reduce((sum, val) => sum + val, 0);

  const categoryData = Object.entries(expensesByCategory)
    .sort((a, b) => b[1] - a[1]) // Sort by amount descending
    .map(([name, amount]) => ({
      name,
      amount,
      percentage: totalExpense > 0 ? ((amount / totalExpense) * 100).toFixed(1) : 0
    }));

  const categoryColors = [
    '#0075EB', '#FF453A', '#00C875', '#FF9F0A', '#8B7CFF', '#30C7D9', '#8E8E93'
  ];

  let averageDivisor = 30;
  if (selectedMonth !== 'all') {
    const isCurrentMonth = selectedMonth === new Date().toISOString().slice(0, 7);
    averageDivisor = isCurrentMonth ? new Date().getDate() : new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]), 0).getDate();
  }
  const totalExpenseForAvg = monthlyTransactions
    .filter(t => t.type === 'expense' && (!excludedFromAvg || !excludedFromAvg.includes(t.category)))
    .reduce((acc, curr) => acc + Number(curr.amount), 0);
  const averageDailySpend = totalExpenseForAvg / (averageDivisor || 1);

  const monthLabel = selectedMonth === 'all' ? 'All time' : new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]) - 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const topExpense = categoryData.length > 0 ? categoryData[0] : null;
  const monthlyExpensesCount = monthlyTransactions.filter(t => t.type === 'expense').length;
  const WIDGETS = {
    'balance': (
      <section key="balance" className="home-hero">
        <span className="home-hero-label">Remaining balance · {monthLabel}</span>
        <h1 className="home-hero-amount">{formatCurrency(remaining)}</h1>
        <div className="home-actions">
          {(dashboardActions || ['add', 'savings', 'convert']).map(action => {
            if (action === 'savings' && features?.savings === false) return null;
            const config = {
              add: { path: '/add', label: 'Add', icon: Plus },
              savings: { path: '/savings', label: 'Savings', icon: PiggyBank },
              convert: { path: '/convert', label: 'Convert', icon: RefreshCw }
            }[action];
            if (!config) return null;
            const Icon = config.icon;
            return (
              <Link to={config.path} className="home-action" key={action}>
                <span className="home-action-icon"><Icon size={21} /></span>{config.label}
              </Link>
            );
          })}
        </div>
        {monthlyBudget > 0 && (
          <div className="home-budget-progress">
            <div className="home-budget-heading">
              <span>Monthly spending target</span>
              <strong>{formatCurrency(expense)} / {formatCurrency(monthlyBudget)}</strong>
            </div>
            <div className="home-budget-track" role="progressbar" aria-label="Monthly spending target" aria-valuemin={0} aria-valuemax={monthlyBudget} aria-valuenow={Math.min(expense, monthlyBudget)}>
              <span className={expense >= monthlyBudget ? 'over' : ''} style={{ width: `${Math.min(100, (expense / monthlyBudget) * 100)}%` }} />
            </div>
          </div>
        )}
      </section>
    ),
    'stats': (
      <div key="stats" className="home-stats">
        <div className="home-stat">
          <span className="home-stat-icon income"><TrendingUp size={16} /></span>
          <span className="home-stat-label">Income</span>
          <span className="home-stat-value">{formatCurrency(income)}</span>
        </div>
        <div className="home-stat">
          <span className="home-stat-icon expense"><TrendingDown size={16} /></span>
          <span className="home-stat-label">Spent</span>
          <span className="home-stat-value">{formatCurrency(expense)}</span>
        </div>
        {features?.savings !== false && (
          <Link to="/savings" className="home-stat home-stat-wide">
            <span className="home-stat-icon savings"><PiggyBank size={16} /></span>
            <div className="home-stat-wide-text">
              <span className="home-stat-label">Total saved</span>
              <span className="home-stat-value">{formatCurrency(savingsAdded)}</span>
            </div>
            <span className="home-stat-goal">Goal {formatCurrency(savingsGoal)}</span>
          </Link>
        )}
      </div>
    ),
    'summary': (
      <div key="summary" className="home-card">
        <h3 className="section-title">Monthly Summary</h3>
        <div className="summary-bar-container">
            <div className="summary-bar income-bar" style={{ width: `${(income / (income+expense+savingsGoal || 1)) * 100}%` }}></div>
            <div className="summary-bar expense-bar" style={{ width: `${(expense / (income+expense+savingsGoal || 1)) * 100}%` }}></div>
            {features?.savings !== false && <div className="summary-bar savings-bar" style={{ width: `${(savingsGoal / (income+expense+savingsGoal || 1)) * 100}%` }}></div>}
        </div>
        <div className="summary-legend">
           <span><span className="dot income-dot"></span> Income</span>
           <span><span className="dot expense-dot"></span> Expense</span>
           {features?.savings !== false && <span><span className="dot savings-dot"></span> Savings</span>}
        </div>
      </div>
    ),
    'breakdown': (
      <div key="breakdown" className="home-card">
        <h3 className="section-title">Spending by category</h3>
        {categoryData.length === 0 ? (
          <p className="empty-state">No expenses this month.</p>
        ) : (
          <div className="category-breakdown-content">
            <div className="pie-chart-container" style={{
              width: '120px', 
              height: '120px', 
              borderRadius: '50%',
              background: (() => {
                let currentAngle = 0;
                const conicStops = categoryData.map((cat, idx) => {
                  const color = categoryColors[idx % categoryColors.length];
                  const percentage = parseFloat(cat.percentage);
                  const start = currentAngle;
                  const end = currentAngle + percentage;
                  currentAngle = end;
                  return `${color} ${start}% ${end}%`;
                });
                return `conic-gradient(${conicStops.join(', ')})`;
              })(),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: 'none'
            }}>
               <div className="pie-chart-inner" style={{
                  width: '84px',
                  height: '84px',
                  borderRadius: '50%',
                  background: 'var(--bg-secondary, #1e1e24)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center'
               }}>
                 <span style={{fontSize: '10px', color: 'var(--text-secondary)', marginBottom: '2px'}}>Remaining</span>
                 <span style={{fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)'}}>
                   {income > 0 ? Math.round((remaining / income) * 100) : 0}%
                 </span>
                 <span style={{fontSize: '10px', fontWeight: 'bold', color: 'var(--text-primary)', marginTop: '2px', textAlign: 'center', padding: '0 4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%'}}>
                   {formatCurrency(remaining)}
                 </span>
               </div>
            </div>

            <div className="category-list" style={{ flex: 1, minWidth: '180px' }}>
              {categoryData.map((cat, idx) => (
                <div key={cat.name} className="category-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '15px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                     <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: categoryColors[idx % categoryColors.length] }}></div>
                     <span>{cat.name} <span style={{ color: 'var(--text-secondary)' }}>({cat.percentage}%)</span></span>
                  </div>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(cat.amount)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    ),
    'debts': features?.debts !== false ? (
      <div key="debts" className="home-card">
        <div className="home-card-head">
          <h3 className="section-title">Upcoming debts</h3>
          <span style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
            Total Owed: <strong style={{ color: 'var(--accent-red)' }}>{formatCurrency(totalOwed)}</strong>
          </span>
        </div>
        <div className="debts-preview-list">
          {debts.filter(d => d.type === 'owe' && d.status !== 'settled').length === 0 && <p className="empty-state" style={{fontSize: '13px'}}>You are debt-free!</p>}
          {debts
            .filter(d => d.type === 'owe' && d.status !== 'settled')
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
            .slice(0, 3)
            .map(debt => (
              <div key={debt.id} className="debt-preview-card">
                <div className="debt-preview-info">
                  <span className="home-row-icon debt"><AlertCircle size={18} /></span>
                  <div>
                    <h4>{debt.person}</h4>
                    <span className="debt-date">Due: {debt.dueDate} ({formatDateToRelative(debt.dueDate)})</span>
                  </div>
                </div>
                <div className="debt-preview-amount">
                  <button 
                    onClick={() => settleDebt(debt.id)} 
                    className="debt-settle-btn"
                    title="Mark as Settled"
                  >
                    <CheckCircle2 size={18} />
                  </button>
                  <h4>{formatCurrency(debt.amount)}</h4>
                </div>
              </div>
            ))
          }
        </div>
      </div>
    ) : null
  };

  const INSIGHTS = {
    'insight-daily': (
      <div key="insight-daily" className="home-insight">
         <span className="home-insight-label">Avg daily spend</span>
         <span className="home-insight-value">{formatCurrency(averageDailySpend)}</span>
      </div>
    ),
    'insight-tx': (
      <div key="insight-tx" className="home-insight">
         <span className="home-insight-label">Transactions</span>
         <span className="home-insight-value">{monthlyExpensesCount}</span>
      </div>
    )
  };

  const renderDashboardContent = () => {
    let rendered = [];
    let currentInsights = [];

    const flushInsights = () => {
       if (currentInsights.length > 0) {
         rendered.push(
           <div key={`insights-group-${rendered.length}`} className="home-card">
             <h3 className="section-title">Insights</h3>
             <div className="home-insights">
               {currentInsights}
             </div>
           </div>
         );
         currentInsights = [];
       }
    };

    const activeLayout = (dashboardLayout && dashboardLayout.length > 0) ? dashboardLayout : DEFAULT_LAYOUT;

    activeLayout.forEach(widget => {
       if (widget.visible === false) return;
       
       if (widget.id.startsWith('insight-')) {
          if (INSIGHTS[widget.id]) currentInsights.push(INSIGHTS[widget.id]);
       } else {
          flushInsights();
          if (WIDGETS[widget.id]) rendered.push(WIDGETS[widget.id]);
       }
    });

    flushInsights();
    return rendered;
  };

  const recentTx = [...(monthlyTransactions || [])]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  const recentCard = (
    <div key="recent" className="home-card home-recent">
      <div className="home-card-head">
        <h3 className="section-title">Transactions</h3>
        <Link to="/history" className="home-see-all">See all</Link>
      </div>
      {recentTx.length === 0 ? (
        <div className="home-empty">
          <p>No transactions yet</p>
          <Link to="/add" className="home-empty-btn"><Plus size={16} /> Add your first</Link>
        </div>
      ) : (
        <div className="home-tx-list">
          {recentTx.map(t => {
            const d = new Date(t.date);
            const when = isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
            const isIn = t.type === 'income';
            return (
              <Link to="/history" key={t.id} className="home-tx">
                <span className={`home-row-icon ${t.type}`}>
                  {isIn ? <ArrowDownLeft size={18} /> : t.type === 'savings' ? <PiggyBank size={18} /> : <ArrowUpRight size={18} />}
                </span>
                <span className="home-tx-text">
                  <span className="home-tx-title">{t.reason || t.category}</span>
                  <span className="home-tx-sub">{t.category}{when ? ` · ${when}` : ''}</span>
                </span>
                <span className={`home-tx-amt ${isIn ? 'pos' : ''}`}>{isIn ? '+' : '−'}{formatCurrency(Number(t.amount))}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );

  const content = renderDashboardContent();
  const firstNonHero = content.findIndex(el => el && el.key !== 'balance' && el.key !== 'stats');
  const insertAt = firstNonHero === -1 ? content.length : firstNonHero;
  const withRecent = [...content.slice(0, insertAt), recentCard, ...content.slice(insertAt)];

  return (
    <div className="dashboard">
      {withRecent}
      <Link to="/stats" className="home-link-row">
        <span>Yearly analytics</span><ChevronRight size={18} />
      </Link>
    </div>
  );
};

export default Dashboard;
