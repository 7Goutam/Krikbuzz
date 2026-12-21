import { askTheMatch } from '../services/askMatchService.js';

export const postAskMatch = async (req, res) => {
  const result = await askTheMatch({
    matchId: req.params.id,
    question: req.body.question,
  });

  res.status(200).json({
    success: true,
    ...result,
  });
};
