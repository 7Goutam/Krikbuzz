import {
  getMatchLeaderboard,
  getUserPredictions,
  submitPrediction,
} from '../services/predictionService.js';

export const createPrediction = async (req, res) => {
  const { predictedRuns, targetOver, innings } = req.body;

  const result = await submitPrediction({
    matchId: req.params.id,
    user: req.user,
    predictedRuns,
    targetOver,
    innings,
  });

  res.status(201).json({
    success: true,
    ...result,
  });
};

export const getLeaderboard = async (req, res) => {
  const result = await getMatchLeaderboard(req.params.id);

  res.status(200).json({
    success: true,
    ...result,
  });
};

export const getMyPredictions = async (req, res) => {
  const result = await getUserPredictions(req.params.id, req.user.id);

  res.status(200).json({
    success: true,
    ...result,
  });
};
