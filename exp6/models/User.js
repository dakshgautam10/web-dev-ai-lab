import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['student', 'warden'], default: 'student' },
    room: { type: String, trim: true, uppercase: true, match: [/^[A-D]-\d{3}$/, 'Room looks like B-112'] },
    lastLoginAt: Date,
  },
  { timestamps: true },
);

// never send the password hash to the browser
userSchema.methods.toSafeJSON = function toSafeJSON() {
  return { id: this._id, name: this.name, email: this.email, role: this.role, room: this.room, lastLoginAt: this.lastLoginAt, createdAt: this.createdAt };
};

export default mongoose.model('User', userSchema);
