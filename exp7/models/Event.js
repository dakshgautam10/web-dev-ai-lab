import mongoose from 'mongoose';

export const CATEGORIES = ['Tech', 'Workshop', 'Talk', 'Cultural', 'Sports'];

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'title is required'], trim: true, minlength: [3, 'title must be at least 3 characters'], maxlength: [80, 'title can be at most 80 characters'] },
    club: { type: String, required: [true, 'club is required'], trim: true, minlength: [2, 'club must be at least 2 characters'], maxlength: [60, 'club can be at most 60 characters'] },
    category: { type: String, required: [true, 'category is required'], enum: { values: CATEGORIES, message: `category must be one of ${CATEGORIES.join(', ')}` } },
    venue: { type: String, required: [true, 'venue is required'], trim: true, maxlength: [60, 'venue can be at most 60 characters'] },
    startsAt: { type: Date, required: [true, 'startsAt is required'] },
    seats: { type: Number, required: [true, 'seats is required'], min: [1, 'seats must be at least 1'], max: [2000, 'seats can be at most 2000'], validate: { validator: Number.isInteger, message: 'seats must be a whole number' } },
    registered: { type: Number, default: 0, min: 0 },
    fee: { type: Number, default: 0, min: [0, 'fee cannot be negative'], max: [5000, 'fee can be at most 5000'] },
    tags: { type: [String], default: [], validate: { validator: (a) => a.length <= 8, message: 'at most 8 tags' } },
  },
  { timestamps: true, toJSON: { virtuals: true, versionKey: false, transform: (_d, r) => { delete r.id; return r; } } },
);
eventSchema.virtual('seatsLeft').get(function seatsLeft() { return Math.max(0, this.seats - this.registered); });
eventSchema.index({ title: 1, club: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
eventSchema.index({ startsAt: 1 });

export default mongoose.model('Event', eventSchema);
