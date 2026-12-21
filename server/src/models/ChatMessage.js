import mongoose from 'mongoose';

const moderationSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['approved', 'flagged', 'blocked'],
      default: 'approved',
    },
    reason: { type: String, default: '' },
    provider: { type: String, default: 'rule-based' },
    checkedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
    },
    userRole: {
      type: String,
      enum: ['fan', 'admin'],
      default: 'fan',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 300,
    },
    moderation: {
      type: moderationSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

chatMessageSchema.index({ matchId: 1, 'moderation.status': 1, createdAt: -1 });

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
