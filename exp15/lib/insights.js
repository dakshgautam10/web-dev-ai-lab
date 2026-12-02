// Prompt for AI spending insights + a rule-based demo version (used when no API key is set)
const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function insightPrompt(s, firstName) {
  const system = `You are wDigAI, a friendly money coach for college students (a lab project by Daksh Gautam).
Write in Markdown with these sections: "## Snapshot" (2 lines), "## What stands out" (3 bullets), "## Budget check" (one line per budget), "## 3 small steps" (numbered, specific and doable this month).
Rules: use ONLY the numbers given; amounts in Indian rupees (₹); be encouraging, not preachy; no investment advice or product names; under 220 words.`;
  const user = `Name: ${firstName}
Month: ${s.month}
Income: ${inr(s.income)} · Expenses: ${inr(s.expense)} · Balance: ${inr(s.balance)} · Savings rate: ${s.savingsRate}%
Spending by category: ${s.byCategory.map((c) => `${c.category} ${inr(c.total)} (${c.n} txns)`).join(', ') || 'none'}
Budgets: ${s.budgets.map((b) => `${b.category} limit ${inr(b.limit)}, spent ${inr(b.spent)} (${b.pct}%)`).join(', ') || 'none set'}
Biggest spending day: ${s.daily.length ? `day ${s.daily.reduce((a, d) => (d.total > a.total ? d : a)).day}` : 'n/a'}`;
  return { system, user };
}

export function demoInsight(s) {
  const top = s.byCategory[0];
  const over = s.budgets.filter((b) => b.pct >= 100); const near = s.budgets.filter((b) => b.pct >= 80 && b.pct < 100);
  return `## Snapshot
You earned **${inr(s.income)}** and spent **${inr(s.expense)}** in ${s.month} — savings rate **${s.savingsRate}%**.

## What stands out
- Biggest category: **${top ? `${top.category} (${inr(top.total)})` : '—'}**.
- ${s.byCategory.length} spending categories, ${s.count} transactions in total.
- ${s.balance >= 0 ? 'You stayed within your income 👍' : 'You spent more than you earned this month.'}

## Budget check
${s.budgets.length ? s.budgets.map((b) => `- ${b.category}: ${inr(b.spent)} of ${inr(b.limit)} (${b.pct}%)${b.pct >= 100 ? ' — over budget' : b.pct >= 80 ? ' — close to the limit' : ''}`).join('\n') : '- No budgets set yet.'}

## 3 small steps
1. ${top ? `Set a weekly cap for ${top.category}.` : 'Add your expenses for a week.'}
2. ${over.length ? `Pause ${over[0].category} spending for the rest of the month.` : near.length ? `Watch ${near[0].category} — it is above 80%.` : 'Add budgets for your top 2 categories.'}
3. Move ${inr(Math.max(100, s.income * 0.1))} to savings on the day money comes in.

> *Demo insights — made from simple rules. Add GEMINI_API_KEY for AI-written insights.*`;
}
