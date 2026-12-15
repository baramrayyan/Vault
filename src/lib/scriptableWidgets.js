const shared = (apiUrl) => `const API_URL = ${JSON.stringify(apiUrl)};

async function main() {
  const request = new Request(API_URL);
  request.timeoutInterval = 20;
  const response = await request.loadJSON();
  const payload = response && response.fields && response.fields.payload && response.fields.payload.stringValue;
  if (!payload) {
    const message = response && response.error && response.error.message;
    throw new Error(message || 'The Vault API returned no widget data.');
  }
  const data = JSON.parse(payload);
  const currency = data.currency || 'USD';
  const money = value => (Number(value) || 0).toFixed(currency === 'JOD' || currency === 'KWD' || currency === 'BHD' ? 3 : 2) + ' ' + currency;
  const widget = new ListWidget();
  widget.backgroundColor = new Color('#111827');
  widget.setPadding(16, 16, 16, 16);
`;

const finish = `
  widget.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  Script.setWidget(widget);
}

main().catch(error => {
  const widget = new ListWidget();
  widget.backgroundColor = new Color('#111827');
  widget.setPadding(16, 16, 16, 16);
  const title = widget.addText('Vault widget unavailable');
  title.textColor = new Color('#F9FAFB');
  title.font = Font.semiboldSystemFont(13);
  widget.addSpacer(6);
  const detail = widget.addText(String(error && error.message || error).slice(0, 180));
  detail.textColor = new Color('#FCA5A5');
  detail.font = Font.systemFont(10);
  Script.setWidget(widget);
}).finally(() => Script.complete());`;

export const makeBalanceWidget = (apiUrl) => `${shared(apiUrl)}
  const title = widget.addText(data.name || 'Vault');
  title.textColor = new Color('#9CA3AF');
  title.font = Font.mediumSystemFont(12);
  widget.addSpacer(10);
  const label = widget.addText('REMAINING THIS MONTH');
  label.textColor = new Color('#9CA3AF');
  label.font = Font.semiboldSystemFont(9);
  widget.addSpacer(4);
  const balance = widget.addText(money(data.remaining));
  balance.textColor = new Color(Number(data.remaining) < 0 ? '#F87171' : '#F9FAFB');
  balance.font = Font.boldSystemFont(26);
  widget.addSpacer(8);
  const spend = widget.addText('Spent ' + money(data.expense));
  spend.textColor = new Color('#60A5FA');
  spend.font = Font.mediumSystemFont(11);
${finish}`;

export const makeMonthlyWidget = (apiUrl) => `${shared(apiUrl)}
  const title = widget.addText((data.name || 'Vault') + '  ·  ' + (data.month || 'This month'));
  title.textColor = new Color('#D1D5DB');
  title.font = Font.mediumSystemFont(12);
  widget.addSpacer(12);
  const row = widget.addStack();
  row.layoutHorizontally();
  const addMetric = (label, value, color) => {
    const column = row.addStack();
    column.layoutVertically();
    const amount = column.addText(money(value));
    amount.textColor = new Color(color);
    amount.font = Font.boldSystemFont(17);
    column.addSpacer(4);
    const caption = column.addText(label);
    caption.textColor = new Color('#9CA3AF');
    caption.font = Font.mediumSystemFont(10);
  };
  addMetric('INCOME', data.income, '#34D399');
  row.addSpacer();
  addMetric('SPENT', data.expense, '#F87171');
  row.addSpacer();
  addMetric('LEFT', data.remaining, '#60A5FA');
  widget.addSpacer();
  const budget = widget.addText('Budget  ' + money(data.monthlyBudget) + '     Savings  ' + money(data.savingsAdded));
  budget.textColor = new Color('#9CA3AF');
  budget.font = Font.systemFont(10);
${finish}`;

export const makeActivityWidget = (apiUrl) => `${shared(apiUrl)}
  const heading = widget.addStack();
  heading.layoutHorizontally();
  const title = heading.addText(data.name || 'Vault');
  title.textColor = new Color('#F9FAFB');
  title.font = Font.boldSystemFont(16);
  heading.addSpacer();
  const total = heading.addText(money(data.remaining));
  total.textColor = new Color(Number(data.remaining) < 0 ? '#F87171' : '#34D399');
  total.font = Font.semiboldSystemFont(14);
  widget.addSpacer(8);
  const subtitle = widget.addText('REMAINING THIS MONTH  ·  ' + (data.month || ''));
  subtitle.textColor = new Color('#9CA3AF');
  subtitle.font = Font.mediumSystemFont(9);
  widget.addSpacer(10);
  for (const tx of (data.recentTransactions || []).slice(0, 4)) {
    const row = widget.addStack();
    row.layoutHorizontally();
    const detail = row.addStack();
    detail.layoutVertically();
    const merchant = detail.addText(tx.reason || tx.category || 'Transaction');
    merchant.textColor = new Color('#F3F4F6');
    merchant.font = Font.mediumSystemFont(11);
    const category = detail.addText(tx.category || 'General');
    category.textColor = new Color('#9CA3AF');
    category.font = Font.systemFont(9);
    row.addSpacer();
    const amount = row.addText((tx.type === 'income' ? '+' : '−') + money(tx.amount));
    amount.textColor = new Color(tx.type === 'income' ? '#34D399' : '#F3F4F6');
    amount.font = Font.semiboldSystemFont(11);
    widget.addSpacer(7);
  }
${finish}`;

export const SCRIPTABLE_WIDGETS = [
  { id: 'balance', title: 'Balance · Small', description: 'A clean remaining balance and monthly spend.', makeScript: makeBalanceWidget },
  { id: 'monthly', title: 'Monthly · Medium', description: 'Income, spending, remaining balance, budget and savings.', makeScript: makeMonthlyWidget },
  { id: 'activity', title: 'Activity · Large', description: 'Remaining balance and your four latest transactions.', makeScript: makeActivityWidget }
];
