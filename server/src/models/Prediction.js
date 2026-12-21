import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    cycleCount: {
      type: Number,
      default: 0,
      min: 0,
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
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    targetOver: {
      type: Number,
      required: true,
      min: 1,
    },
    predictedRuns: {
      type: Number,
      required: true,
      min: 0,
      max: 60,
    },
    actualRuns: {
      type: Number,
      default: null,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'locked', 'scored'],
      default: 'pending',
    },
    pointsAwarded: {
      type: Number,
      default: 0,
      min: 0,
    },
    lockedAt: { type: Date, default: null },
    scoredAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

// Prevents duplicate predictions by the same user for the same match cycle, innings & over
predictionSchema.index(
  { matchId: 1, cycleCount: 1, userId: 1, innings: 1, targetOver: 1 },
  { unique: true }
);

// Fast leaderboard aggregation
predictionSchema.index({ matchId: 1, status: 1, pointsAwarded: -1 });

export const Prediction = mongoose.model('Prediction', predictionSchema);
