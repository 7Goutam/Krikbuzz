import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    shortName: { type: String, required: true, trim: true, maxlength: 5 },
    color: { type: String, default: '#10b981' },
  },
  { _id: false }
);

const extrasSchema = new mongoose.Schema(
  {
    wides: { type: Number, default: 0, min: 0 },
    noballs: { type: Number, default: 0, min: 0 },
    byes: { type: Number, default: 0, min: 0 },
    legbyes: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const scoreSchema = new mongoose.Schema(
  {
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0, max: 10 },
    legalBalls: { type: Number, default: 0, min: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: Number, default: 0, min: 0 },
    extras: { type: extrasSchema, default: () => ({}) },
  },
  { _id: false }
);

const batterStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0, min: 0 },
    balls: { type: Number, default: 0, min: 0 },
    fours: { type: Number, default: 0, min: 0 },
    sixes: { type: Number, default: 0, min: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: '' },
  },
  { _id: false }
);

const bowlerStatSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    legalBalls: { type: Number, default: 0, min: 0 },
    overs: { type: String, default: '0.0' },
    runsConceded: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const overSummarySchema = new mongoose.Schema(
  {
    innings: { type: Number, enum: [1, 2], required: true },
    overNumber: { type: Number, required: true, min: 1 }, // 1-indexed over number
    runs: { type: Number, default: 0, min: 0 },
    wickets: { type: Number, default: 0, min: 0 },
    legalBalls: { type: Number, default: 0, min: 0 },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      enum: ['T10', 'T20', 'ODI'],
      default: 'T10',
    },
    totalOvers: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
      default: 10,
    },
    venue: {
      type: String,
      default: 'Krikbuzz Arena, Bengaluru',
      trim: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'innings_break', 'completed'],
      default: 'live',
      index: true,
    },
    teams: {
      teamA: { type: teamSchema, required: true },
      teamB: { type: teamSchema, required: true },
    },
    innings: {
      type: Number,
      enum: [1, 2],
      default: 1,
    },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    target: { type: Number, default: null },
    score: { type: scoreSchema, default: () => ({}) },
    firstInningsScore: {
      battingTeam: { type: String, default: null },
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      legalBalls: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      runRate: { type: Number, default: 0 },
    },
    currentPlayers: {
      striker: { type: String, default: '' },
      nonStriker: { type: String, default: '' },
      bowler: { type: String, default: '' },
    },
    battingCard: { type: [batterStatSchema], default: [] },
    bowlingCard: { type: [bowlerStatSchema], default: [] },
    overSummaries: { type: [overSummarySchema], default: [] },
    lastSeq: {
      type: Number,
      default: 0,
      min: 0,
    },
    result: { type: String, default: null },
    cycleCount: { type: Number, default: 0, min: 0 },
    lastBallAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

matchSchema.methods.toSummary = function () {
  const remainingBalls = Math.max(0, this.totalOvers * 6 - this.score.legalBalls);
  const runsNeeded =
    this.target !== null ? Math.max(0, this.target - this.score.runs) : null;
  const requiredRunRate =
    this.innings === 2 && this.target !== null && remainingBalls > 0
      ? Number(((runsNeeded / remainingBalls) * 6).toFixed(2))
      : null;

  return {
    id: this.matchId,
    matchId: this.matchId,
    title: this.title,
    format: this.format,
    totalOvers: this.totalOvers,
    venue: this.venue,
    status: this.status,
    teams: this.teams,
    innings: this.innings,
    battingTeam: this.battingTeam,
    bowlingTeam: this.bowlingTeam,
    target: this.target,
    runsNeeded,
    ballsRemaining: remainingBalls,
    requiredRunRate,
    score: this.score,
    firstInningsScore: this.firstInningsScore,
    currentPlayers: this.currentPlayers,
    lastSeq: this.lastSeq,
    result: this.result,
    cycleCount: this.cycleCount,
    lastBallAt: this.lastBallAt,
    updatedAt: this.updatedAt,
  };
};

export const Match = mongoose.model('Match', matchSchema);
