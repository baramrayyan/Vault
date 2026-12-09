import React, { useMemo, useState } from 'react';
import { CreditCard, Lock, Copy, Check, RefreshCw, Power, Zap, ShieldCheck, ChevronDown, Smartphone, AlertTriangle, Send } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../context/AuthContext';
import { walletInboxUrl, FIRESTORE_RULES_SNIPPET } from '../lib/walletSync';
import './WalletSync.css';

const authErrorText = (e) => {
  const code = e?.code || '';
  if (code.includes('wrong-password') || code.includes('invalid-credential')) return 'That password is not correct.';
  if (code.includes('too-many-requests')) return 'Too many attempts. Wait a minute and try again.';
  return 'Could not verify your password. Try again.';
};

const PasswordGate = ({ email, buttonLabel, onVerified, busy: outerBusy }) => {
  const { verifyPassword } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError('');
    try {
      await verifyPassword(password);
    } catch (err) {
      setError(authErrorText(err));
      setBusy(false);
      return;
    }
    try {
      setPassword('');
      await onVerified();
    } catch (err) {
      console.error(err);
      setError(err?.code === 'permission-denied'
        ? 'Firebase blocked this. Add the Wallet sync rules (One-time Firebase setup, below) and try again.'
        : 'Something went wrong creating your link. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="ws-gate" onSubmit={submit}>
      <label className="ws-label" htmlFor="ws-password">Confirm it's you</label>
      <div className="ws-gate-email">{email}</div>
      <input
        id="ws-password"
        type="password"
        autoComplete="current-password"
        placeholder="Your FinVault password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="ws-input"
      />
      {error && <div className="ws-error">{error}</div>}
      <button type="submit" className="submit-btn" disabled={!password || busy || outerBusy}>
        <Lock size={16} /> {busy ? 'Checking…' : buttonLabel}
      </button>
    </form>
  );
};

const WalletSync = () => {
  const { currentUser } = useAuth();
  const {
    walletCode, walletError, createWalletCode, disableWalletSync,
    sideAccounts, updateSideAccount, transactions, sideAccountTxs, formatCurrency, confirmAction
  } = useFinance();

  const [unlocked, setUnlocked] = useState(false);
  const [mode, setMode] = useState(null); // 'rotate' | null
  const [copied, setCopied] = useState(null);
  const [cardDrafts, setCardDrafts] = useState({});
  const [savedCard, setSavedCard] = useState(null);
  const [showRules, setShowRules] = useState(false);
  const [testState, setTestState] = useState(null);

  const link = walletCode ? walletInboxUrl(walletCode) : '';

  const recent = useMemo(() => {
    const names = Object.fromEntries(sideAccounts.map(a => [a.id, a.name]));
    return [
      ...transactions.filter(t => t.source === 'wallet').map(t => ({ ...t, accountName: 'Main account' })),
      ...sideAccountTxs.filter(t => t.source === 'wallet').map(t => ({ ...t, accountName: names[t.accountId] || 'Side account' }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);
  }, [transactions, sideAccountTxs, sideAccounts]);

  const copy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      window.prompt('Copy this:', text);
    }
  };

  const handleTurnOff = async () => {
    const ok = await confirmAction('Turn off Wallet sync? Your current link stops working right away. You can create a new one later.');
    if (!ok) return;
    await disableWalletSync();
    setUnlocked(false);
  };

  const saveCard = async (account) => {
    const value = (cardDrafts[account.id] ?? account.walletCard ?? '').trim();
    await updateSideAccount(account.id, { walletCard: value });
    setSavedCard(account.id);
    setTimeout(() => setSavedCard(null), 1500);
  };

  const sendTest = async () => {
    setTestState('sending');
    try {
      const res = await fetch(link, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            merchant: { stringValue: 'Test · Café Lisboa' },
            amount: { stringValue: '€3,20' },
            card: { stringValue: 'Test card' }
          }
        })
      });
      if (res.ok) setTestState('ok');
      else setTestState(res.status === 403 ? 'denied' : 'failed');
    } catch {
      setTestState('failed');
    }
  };

  const status = !walletCode ? 'off' : walletError ? 'error' : 'on';

  return (
    <div className="ws-page">
      <header className="ws-hero-banner">
        <div className="ws-hero-card" aria-hidden="true">
          <span className="ws-hero-card-name">FinVault</span>
          <span className="ws-hero-chip" />
          <span className="ws-hero-card-foot"><span>Apple Pay</span><CreditCard size={18} /></span>
        </div>
        <div className="ws-head">
          <div>
            <p className="ws-eyebrow">Automatic logging</p>
            <h2 className="ws-title">Wallet sync</h2>
          </div>
          <span className={`ws-status ws-status-${status}`}>
            <span className="ws-status-dot" />
            {status === 'on' ? 'Active' : status === 'error' ? 'Needs setup' : 'Off'}
          </span>
        </div>
        <p className="ws-intro">
          Tap your card or phone to pay, and your iPhone sends the merchant and amount straight into FinVault. No server is involved: the app stays on GitHub Pages, and taps go to your own Firebase database.
        </p>
      </header>

      {walletError && (
        <div className="ws-alert"><AlertTriangle size={18} /> <span>{walletError}</span></div>
      )}

      {/* Private link */}
      <section className="ws-card ws-hero">
        <div className="ws-hero-top">
          <div className="ws-hero-icon"><ShieldCheck size={22} /></div>
          <div>
            <h3>Your private logging link</h3>
            <p>Only you can see it after confirming your password. Anyone with this link can add taps, so keep it to yourself.</p>
          </div>
        </div>

        {!walletCode && (
          <PasswordGate
            email={currentUser?.email}
            buttonLabel="Create my private link"
            onVerified={async () => { await createWalletCode(); setUnlocked(true); }}
          />
        )}

        {walletCode && !unlocked && (
          <PasswordGate email={currentUser?.email} buttonLabel="Show my link" onVerified={async () => setUnlocked(true)} />
        )}

        {walletCode && unlocked && mode !== 'rotate' && (
          <>
            <div className="ws-link" data-testid="wallet-link">{link}</div>
            <div className="ws-actions">
              <button className="ws-btn ws-btn-primary" onClick={() => copy(link, 'link')}>
                {copied === 'link' ? <Check size={16} /> : <Copy size={16} />} {copied === 'link' ? 'Copied' : 'Copy link'}
              </button>
              <button className="ws-btn" onClick={() => setMode('rotate')}><RefreshCw size={16} /> New link</button>
              <button className="ws-btn ws-btn-ghost" onClick={handleTurnOff} aria-label="Turn off Wallet sync"><Power size={16} /></button>
            </div>
            <button className="ws-test" onClick={sendTest} disabled={testState === 'sending'}>
              <Send size={15} /> {testState === 'sending' ? 'Sending…' : 'Send a test tap'}
            </button>
            {testState === 'ok' && <div className="ws-note ws-note-ok">Test sent. "Test · Café Lisboa" (3.20) should appear in your main account in a moment. You can delete it from History.</div>}
            {testState === 'denied' && <div className="ws-note ws-note-bad">Firebase refused the test. Add the Wallet sync rules below once, then try again.</div>}
            {testState === 'failed' && <div className="ws-note ws-note-bad">The test didn't go through. Check your connection and try again.</div>}
          </>
        )}

        {walletCode && unlocked && mode === 'rotate' && (
          <>
            <p className="ws-warn">A new link replaces the old one, and your Shortcut stops working until you paste the new link into it.</p>
            <PasswordGate
              email={currentUser?.email}
              buttonLabel="Create a new link"
              onVerified={async () => { await createWalletCode(); setMode(null); }}
            />
            <button className="ws-btn ws-btn-ghost ws-cancel" onClick={() => setMode(null)}>Cancel</button>
          </>
        )}
      </section>

      {/* Card routing */}
      <section className="ws-section">
        <h3 className="ws-section-title"><CreditCard size={18} /> Which card goes where</h3>
        <p className="ws-muted">
          Taps go to your <strong>main account</strong> by default. To send a card's taps to a side account, type the card name exactly as Apple Wallet shows it.
        </p>
        {sideAccounts.length === 0 ? (
          <div className="ws-card ws-empty">No side accounts yet. Every tap will go to your main account.</div>
        ) : (
          <div className="ws-card ws-routes">
            {sideAccounts.map((a) => {
              const draft = cardDrafts[a.id] ?? a.walletCard ?? '';
              const dirty = draft.trim() !== (a.walletCard || '');
              return (
                <div className="ws-route" key={a.id}>
                  <div className="ws-route-name">{a.name}</div>
                  <div className="ws-route-row">
                    <input
                      className="ws-input"
                      placeholder="Card name, e.g. Revolut Business"
                      value={draft}
                      onChange={(e) => setCardDrafts(d => ({ ...d, [a.id]: e.target.value }))}
                      aria-label={`Wallet card for ${a.name}`}
                    />
                    <button className="ws-btn" disabled={!dirty && savedCard !== a.id} onClick={() => saveCard(a)}>
                      {savedCard === a.id ? <Check size={16} /> : 'Save'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent */}
      <section className="ws-section">
        <h3 className="ws-section-title"><Zap size={18} /> Recently logged by tap</h3>
        {recent.length === 0 ? (
          <div className="ws-card ws-empty">Nothing yet. Your next Apple Pay tap will show up here.</div>
        ) : (
          <div className="ws-card ws-recent">
            {recent.map((t) => (
              <div className="ws-recent-row" key={t.id}>
                <div>
                  <div className="ws-recent-title">{t.reason}</div>
                  <div className="ws-recent-sub">{t.category} · {t.accountName}</div>
                </div>
                <div className={`ws-recent-amt ${t.type === 'income' ? 'pos' : ''}`}>
                  {t.type === 'income' ? '+' : '−'}{formatCurrency(Number(t.amount))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Setup steps */}
      <section className="ws-section">
        <h3 className="ws-section-title"><Smartphone size={18} /> Set up on your iPhone</h3>
        <ol className="ws-steps">
          <li>
            <strong>Add FinVault to your Home Screen.</strong> Open it in Safari, tap Share, then <em>Add to Home Screen</em>.
          </li>
          <li>
            <strong>Create the automation.</strong> Open <em>Shortcuts</em> → <em>Automation</em> → <em>+</em> → <em>Transaction</em>. Pick your cards, choose <em>Run Immediately</em>, then <em>New Blank Automation</em>.
          </li>
          <li>
            <strong>Add "Get Contents of URL".</strong> Paste your private link as the URL. Tap the arrow to show more: set Method to <em>POST</em> and Request Body to <em>JSON</em>.
          </li>
          <li>
            <strong>Add the details.</strong> Add a field named <code>fields</code> of type <em>Dictionary</em>. Inside it, add three <em>Dictionary</em> fields named <code>merchant</code>, <code>amount</code> and <code>card</code>. Inside each one, add a <em>Text</em> field named <code>stringValue</code> and pick the matching value from the Shortcut Input: <em>Merchant</em>, <em>Amount</em>, and <em>Card or Pass</em>.
            <pre className="ws-code">{`fields
├ merchant → stringValue: Merchant
├ amount   → stringValue: Amount
└ card     → stringValue: Card or Pass`}</pre>
          </li>
          <li>
            <strong>Done.</strong> Pay with Apple Pay. The tap appears in FinVault within seconds, with the category you used last time for that shop.
          </li>
        </ol>
      </section>

      {/* One-time Firebase rules */}
      <section className="ws-section">
        <button className="ws-collapse" onClick={() => setShowRules(s => !s)} aria-expanded={showRules}>
          <span><ShieldCheck size={18} /> One-time Firebase setup (owner only)</span>
          <ChevronDown size={18} className={showRules ? 'rot' : ''} />
        </button>
        {showRules && (
          <div className="ws-card ws-rules">
            <p className="ws-muted">
              In the Firebase console, open <em>Firestore Database</em> → <em>Rules</em>. Paste this block inside <code>match /databases/{'{database}'}/documents {'{ … }'}</code>, next to your other rules, then tap <em>Publish</em>. It lets your Shortcut add taps only with your private code, and only you can read them.
            </p>
            <pre className="ws-code ws-code-rules">{FIRESTORE_RULES_SNIPPET}</pre>
            <button className="ws-btn ws-btn-primary" onClick={() => copy(FIRESTORE_RULES_SNIPPET, 'rules')}>
              {copied === 'rules' ? <Check size={16} /> : <Copy size={16} />} {copied === 'rules' ? 'Copied' : 'Copy rules'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export default WalletSync;
