import mongoose from 'mongoose';

export const CATEGORIES = ['Electrical', 'Plumbing', 'Wi-Fi', 'Cleaning', 'Furniture', 'Mess', 'Other'];
export const STATUSES = ['open', 'in-progress', 'resolved'];
export const PRIORITIES = ['low', 'medium', 'high'];

const complaintSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, minlength: [4, 'Title must be at least 4 characters'], maxlength: [80, 'Title can be at most 80 characters'] },
    category: { type: String, required: [true, 'Category is required'], enum: { values: CATEGORIES, message: 'Unknown category' } },
    description: { type: String, required: [true, 'Describe the problem'], trim: true, minlength: [10, 'Describe it in at least 10 characters'], maxlength: [500, 'Keep it under 500 characters'] },
    priority: { type: String, enum: { values: PRIORITIES, message: 'Priority must be low, medium or high' }, default: 'medium' },
    status: { type: String, enum: STATUSES, default: 'open' },
    room: { type: String, required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    wardenNote: { type: String, trim: true, maxlength: 200, default: '' },
    history: [{ status: String, note: String, by: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
);
complaintSchema.index({ student: 1, createdAt: -1 });
complaintSchema.index({ status: 1, priority: 1 });

export default mongoose.model('Complaint', complaintSchema);
