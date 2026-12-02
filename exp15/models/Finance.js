// wDigAI data: transactions, monthly budgets and saved AI insights (all owned by one user)
import mongoose from 'mongoose';

export const EXPENSE_CATS = ['Food', 'Travel', 'Rent', 'Shopping', 'Bills', 'Education', 'Entertainment', 'Health', 'Other'];
export const INCOME_CATS = ['Pocket money', 'Stipend', 'Salary', 'Freelance', 'Other'];
const owner = { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true };
const MONTH_RX = /^\d{4}-(0[1-9]|1[0-2])$/;

const txSchema = new mongoose.Schema(
  {
    owner,
    type: { type: String, required: [true, 'Choose income or expense'], enum: { values: ['income', 'expense'], message: 'type must be income or expense' } },
    amount: { type: Number, required: [true, 'Amount is required'], min: [1, 'Amount must be at least ₹1'], max: [10_000_000, 'Amount is too large'] },
    category: {
      type: String, required: [true, 'Category is required'],
      validate: { validator(v) { return (this.type === 'income' ? INCOME_CATS : EXPENSE_CATS).includes(v); }, message: 'Pick a category from the list' },
    },
    note: { type: String, trim: true, maxlength: [80, 'Note can be at most 80 characters'], default: '' },
    date: { type: Date, required: [true, 'Date is required'], validate: { validator: (d) => d <= new Date(Date.now() + 86_400_000), message: 'Date cannot be in the future' } },
  },
  { timestamps: true, versionKey: false },
);
txSchema.index({ owner: 1, date: -1 });           // a user's month view, newest first

const budgetSchema = new mongoose.Schema(
  {
    owner,
    month: { type: String, required: true, match: [MONTH_RX, 'month looks like 2026-12'] },
    category: { type: String, required: true, enum: { values: EXPENSE_CATS, message: 'Unknown category' } },
    limit: { type: Number, required: [true, 'Limit is required'], min: [100, 'Limit must be at least ₹100'], max: [1_000_000, 'Limit is too large'] },
  },
  { timestamps: true, versionKey: false },
);
budgetSchema.index({ owner: 1, month: 1, category: 1 }, { unique: true });

const insightSchema = new mongoose.Schema(
  { owner, month: { type: String, match: MONTH_RX }, text: { type: String, maxlength: 6000 }, provider: String, model: String, demo: Boolean },
  { timestamps: true, versionKey: false },
);

export const Tx = mongoose.model('Transaction', txSchema);
export const Budget = mongoose.model('Budget', budgetSchema);
export const Insight = mongoose.model('Insight', insightSchema);
export { MONTH_RX };
