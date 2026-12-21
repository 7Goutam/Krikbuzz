import mongoose from 'mongoose';

const scoreSnapshotSchema = new mongoose.Schema(
  {
    runs: { type: Number, required: true, min: 0 },
    wickets: { type: Number, required: true, min: 0, max: 10 },
    legalBalls: { type: Number, required: true, min: 0 },
    overs: { type: String, required: true },
    runRate: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    overNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    ballInOver: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    label: {
      type: String,
      required: true,
    },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runsOffBat: { type: Number, default: 0, min: 0, max: 6 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    extraRuns: { type: Number, default: 0, min: 0 },
    totalRuns: { type: Number, required: true, min: 0 },
    isLegalDelivery: { type: Boolean, required: true },
    isBoundary: { type: Boolean, default: false },
    isWicket: { type: Boolean, default: false },
    wicketType: {
      type: String,
      enum: ['none', 'bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket'],
      default: 'none',
    },
    dismissedBatter: { type: String, default: null },
    displayToken: { type: String, required: true },
    commentary: { type: String, default: '' },
    aiCommentary: { type: String, default: null },
    aiCommentaryStatus: {
      type: String,
      enum: ['pending', 'generated', 'skipped', 'failed'],
      default: 'pending',
    },
    scoreSnapshot: { type: scoreSnapshotSchema, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  }
);

// Guarantees strictly unique, ordered sequence numbers per match
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
// Fast aggregation for per-over prediction scoring and Ask the Match queries
ballSchema.index({ matchId: 1, innings: 1, overNumber: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
