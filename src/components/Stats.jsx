import React, { useState, useMemo } from 'react';
import './Stats.css';
import { useFinance } from '../context/FinanceContext';
import { BarChart2, TrendingUp, TrendingDown, Award, AlertCircle } from 'lucide-react';

const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const Stats = () => {
  const { transactions, formatCurrency } = useFinance();
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [hoveredMonth, setHoveredMonth] = useState(null);

  const yearOptions = useMemo(() => {
    const years = new Set();
    years.add(currentYear);
    transactions.forEach(t => {
      const year = parseInt(t.date.split('-')[0]);
      if (!isNaN(year)) years.add(year);
    });
    return Array.from(years).sort((a,b) => b - a).map(y => y.toString());
  }, [transactions, currentYear]);

  const stats = useMemo(() => {
    const months = Array.from({length: 12}, (_, i) => ({ month: i+1, income: 0, expense: 0 }));
    let incCategories = {};
    let expCategories = {};

    transactions.forEach(t => {
      if (t.type === 'savings') return;
      if (!t.date.startsWith(selectedYear)) return;
      
      const monthIndex = parseInt(t.date.split('-')[1]) - 1;
      const amt = parseFloat(t.amount);
      
      if (t.type === 'income') {
        months[monthIndex].income += amt;
        incCategories[t.category] = (incCategories[t.category] || 0) + amt;
      } else {
        months[monthIndex].expense += amt;
        expCategories[t.category] = (expCategories[t.category] || 0) + amt;
      }
    });

    const highestInc = Object.entries(incCategories).sort((a,b) => b[1] - a[1])[0];
    const highestExp = Object.entries(expCategories).sort((a,b) => b[1] - a[1])[0];
    
    const maxVal = Math.max(...months.map(m => Math.max(m.income, m.expense)));

    return { months, highestInc, highestExp, maxVal };
  }, [transactions, selectedYear]);

  const yearlyInsights = useMemo(() => {
    const totalYearlyInc = stats.months.reduce((acc, m) => acc + m.income, 0);
    const totalYearlyExp = stats.months.reduce((acc, m) => acc + m.expense, 0);
    const activeMonths = stats.months.filter(m => m.income > 0 || m.expense > 0).length;
    const avgMonthlyExp = activeMonths > 0 ? totalYearlyExp / activeMonths : 0;
    const yearlyNet = totalYearlyInc - totalYearlyExp;
    const highestMonthExp = [...stats.months].sort((a, b) => b.expense - a.expense)[0];
    
    return {
      avgMonthlyExp,
      yearlyNet,
      highestMonthExp,
      activeMonths
    };
  }, [stats]);

  return (
    <div className="stats-container">
      <div className="stats-head">
        <h2 className="stats-title">Analytics</h2>
        <select 
          value={selectedYear} 
          onChange={e => setSelectedYear(e.target.value)}
          className="stats-year-select"
        >
          {yearOptions.map(y => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      <div className="stats-top-grid">
        <div className="stats-tile">
          <div className="stats-tile-head income">
            <span className="stats-tile-icon"><TrendingUp size={16} /></span> <span>Top Income</span>
          </div>
          {stats.highestInc ? (
            <>
              <h3 className="stats-tile-name">{stats.highestInc[0]}</h3>
              <p className="stats-num stats-tile-amt">{formatCurrency(stats.highestInc[1])}</p>
            </>
          ) : <p className="stats-nodata">No data</p>}
        </div>
        
        <div className="stats-tile">
          <div className="stats-tile-head expense">
            <span className="stats-tile-icon"><TrendingDown size={16} /></span> <span>Top Expense</span>
          </div>
          {stats.highestExp ? (
            <>
              <h3 className="stats-tile-name">{stats.highestExp[0]}</h3>
              <p className="stats-num stats-tile-amt">{formatCurrency(stats.highestExp[1])}</p>
            </>
          ) : <p className="stats-nodata">No data</p>}
        </div>
      </div>

      {yearlyInsights.activeMonths > 0 && (
        <div className="stats-card">
          <h3 className="stats-card-title">Yearly insights</h3>
          <div className="stats-insights-grid">
            <div className="stats-insight">
               <span className="stats-insight-label">Avg Monthly Spend</span>
               <span className="stats-num stats-insight-value">{formatCurrency(yearlyInsights.avgMonthlyExp)}</span>
            </div>
            <div className="stats-insight">
               <span className="stats-insight-label">Yearly Net</span>
               <span className="stats-num stats-insight-value" style={{ color: yearlyInsights.yearlyNet >= 0 ? 'var(--accent-color)' : 'var(--accent-red)' }}>{yearlyInsights.yearlyNet >= 0 ? '+' : ''}{formatCurrency(yearlyInsights.yearlyNet)}</span>
            </div>
            <div className="stats-insight">
               <span className="stats-insight-label">Peak Expense</span>
               <span className="stats-num stats-insight-value">{yearlyInsights.highestMonthExp && yearlyInsights.highestMonthExp.expense > 0 ? monthLabels[yearlyInsights.highestMonthExp.month - 1] : 'N/A'}</span>
               {yearlyInsights.highestMonthExp && yearlyInsights.highestMonthExp.expense > 0 && <span className="stats-num stats-insight-sub">{formatCurrency(yearlyInsights.highestMonthExp.expense)}</span>}
            </div>
            <div className="stats-insight">
               <span className="stats-insight-label">Active Months</span>
               <span className="stats-num stats-insight-value">{yearlyInsights.activeMonths}</span>
            </div>
          </div>
        </div>
      )}

      <div className="stats-card">
        <h3 className="stats-card-title">Monthly breakdown</h3>
        <div className="chart-container" style={{display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '200px', gap: '4px'}}>
          {stats.months.map((m, i) => {
            const incHeight = stats.maxVal > 0 ? (m.income / stats.maxVal) * 100 : 0;
            const expHeight = stats.maxVal > 0 ? (m.expense / stats.maxVal) * 100 : 0;
            const net = m.income - m.expense;
            return (
              <div 
                key={i} 
                style={{display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: '8px', position: 'relative', cursor: 'pointer'}}
                onMouseEnter={() => setHoveredMonth(i)}
                onMouseLeave={() => setHoveredMonth(null)}
                onClick={() => setHoveredMonth(hoveredMonth === i ? null : i)}
              >
                {hoveredMonth === i && (
                  <div className="stats-tooltip" style={{position: 'absolute', bottom: 'calc(100% + 8px)', zIndex: 10, padding: '12px', width: 'max-content', pointerEvents: 'none', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '4px', background: 'var(--bg-secondary)', borderRadius: '12px', boxShadow: '0 8px 24px rgba(0,0,0,0.3)', border: '1px solid var(--hairline-strong)'}}>
                    <span style={{color: 'var(--text-primary)', fontWeight: 'bold', fontSize: '12px', marginBottom: '4px'}}>{monthLabels[i]} {selectedYear}</span>
                    <span style={{color: 'var(--accent-color)', fontSize: '13px', display: 'flex', justifyContent: 'space-between', gap: '16px'}}><span>Income:</span> <span>{formatCurrency(m.income)}</span></span>
                    <span style={{color: 'var(--accent-red)', fontSize: '13px', display: 'flex', justifyContent: 'space-between', gap: '16px'}}><span>Expense:</span> <span>{formatCurrency(m.expense)}</span></span>
                    <div style={{height: '1px', background: 'var(--hairline-strong)', margin: '4px 0'}}></div>
                    <span style={{fontWeight: 'bold', fontSize: '13px', color: net >= 0 ? 'var(--accent-color)' : 'var(--accent-red)', display: 'flex', justifyContent: 'space-between', gap: '16px'}}><span>Net:</span> <span>{net >= 0 ? '+' : ''}{formatCurrency(net)}</span></span>
                  </div>
                )}
                <div style={{display: 'flex', gap: '2px', height: '160px', alignItems: 'flex-end', width: '100%', justifyContent: 'center'}}>
                  <div style={{width: '40%', height: `${incHeight}%`, background: 'var(--accent-color)', borderRadius: '4px 4px 1px 1px', minHeight: incHeight > 0 ? '4px' : '0'}}></div>
                  <div style={{width: '40%', height: `${expHeight}%`, background: 'var(--accent-red)', borderRadius: '4px 4px 1px 1px', minHeight: expHeight > 0 ? '4px' : '0'}}></div>
                </div>
                <span style={{fontSize: '10px', color: 'var(--text-secondary)'}}>{monthLabels[i]}</span>
              </div>
            )
          })}
        </div>
        <div style={{display: 'flex', justifyContent: 'center', gap: '16px', marginTop: '16px', fontSize: '12px', color: 'var(--text-secondary)'}}>
           <span style={{display: 'flex', alignItems: 'center', gap: '4px'}}><div style={{width: '8px', height: '8px', background: 'var(--accent-color)', borderRadius: '50%'}}></div> Income</span>
           <span style={{display: 'flex', alignItems: 'center', gap: '4px'}}><div style={{width: '8px', height: '8px', background: 'var(--accent-red)', borderRadius: '50%'}}></div> Expense</span>
        </div>
      </div>
    </div>
  );
};

export default Stats;
