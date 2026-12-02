import mongoose from 'mongoose';
import { sgpa, hasBacklog } from '../lib/grades.js';

export const BRANCHES = ['CSE', 'IT', 'ECE', 'ME', 'CE'];

const markSchema = new mongoose.Schema({
  subject: { type: String, required: [true, 'subject is required'], trim: true, maxlength: 60 },
  code: { type: String, required: [true, 'code is required'], trim: true, uppercase: true, match: [/^[A-Z]{2,4}\d{3}$/, 'code looks like CS501'] },
  credits: { type: Number, required: true, min: [1, 'credits 1–5'], max: [5, 'credits 1–5'] },
  internal: { type: Number, required: true, min: [0, 'internal 0–30'], max: [30, 'internal 0–30'] },
  external: { type: Number, required: true, min: [0, 'external 0–70'], max: [70, 'external 0–70'] },
}, { _id: false });

const studentSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'name is required'], trim: true, minlength: [2, 'name must be at least 2 characters'], maxlength: [60, 'name can be at most 60 characters'] },
    rollNo: { type: String, required: [true, 'rollNo is required'], trim: true, uppercase: true, match: [/^\d{2}[A-Z]{3,5}\d{3,4}$/, 'rollNo looks like 23BCON1234'] },
    email: { type: String, required: [true, 'email is required'], trim: true, lowercase: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'email is not valid'] },
    branch: { type: String, required: [true, 'branch is required'], enum: { values: BRANCHES, message: `branch must be one of ${BRANCHES.join(', ')}` } },
    semester: { type: Number, required: [true, 'semester is required'], min: [1, 'semester 1–8'], max: [8, 'semester 1–8'] },
    marks: { type: [markSchema], default: [], validate: { validator: (a) => a.length <= 10, message: 'at most 10 subjects' } },
    // stored (not virtual) so MongoDB can sort, filter and index by them
    sgpa: { type: Number, default: 0 },
    backlog: { type: Boolean, default: false },
  },
  { timestamps: true },
);

// recalculate SGPA whenever marks change (save and findOneAndUpdate)
studentSchema.pre('save', function calc() { this.sgpa = sgpa(this.marks); this.backlog = hasBacklog(this.marks); });

// OPT 1 — indexes for the real queries (see OPTIMIZATION.md)
studentSchema.index({ rollNo: 1 }, { unique: true });
studentSchema.index({ email: 1 }, { unique: true });
studentSchema.index({ branch: 1, sgpa: -1, _id: 1 });   // toppers per branch
studentSchema.index({ semester: 1, branch: 1 });         // class lists
studentSchema.index({ backlog: 1, sgpa: 1 });            // students with backlogs

export default mongoose.model('Student', studentSchema);
