// Item = one lost or found thing on campus
import mongoose from 'mongoose';

export const CATEGORIES = ['Electronics', 'ID card', 'Books & notes', 'Keys', 'Bottle', 'Clothing', 'Wallet', 'Other'];
export const TYPES = ['lost', 'found'];
export const STATUSES = ['open', 'returned'];

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: [2, 'Title must be at least 2 characters'], maxlength: [80, 'Title can be at most 80 characters'] },
    type: { type: String, required: [true, 'Choose lost or found'], enum: { values: TYPES, message: 'Type must be lost or found' } },
    category: { type: String, required: [true, 'Category is required'], enum: { values: CATEGORIES, message: 'Unknown category' } },
    description: { type: String, trim: true, maxlength: [300, 'Description can be at most 300 characters'], default: '' },
    location: { type: String, required: [true, 'Location is required'], trim: true, minlength: [2, 'Location must be at least 2 characters'], maxlength: [60, 'Location can be at most 60 characters'] },
    date: {
      type: Date, required: [true, 'Date is required'],
      validate: { validator: (d) => d <= new Date(Date.now() + 60_000), message: 'Date cannot be in the future' },
    },
    contactName: { type: String, required: [true, 'Contact name is required'], trim: true, maxlength: [50, 'Name can be at most 50 characters'] },
    contact: {
      type: String, required: [true, 'Phone or email is required'], trim: true,
      validate: { validator: (v) => /^[6-9]\d{9}$/.test(v) || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), message: 'Enter a 10-digit mobile or an email' },
    },
    status: { type: String, enum: { values: STATUSES, message: 'Status must be open or returned' }, default: 'open' },
  },
  { timestamps: true },
);

// list queries filter by type/status and sort by newest — one compound index serves them
itemSchema.index({ type: 1, status: 1, date: -1 });

export default mongoose.model('Item', itemSchema);
