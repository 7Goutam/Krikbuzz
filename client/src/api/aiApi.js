import { apiClient } from './client.js';

export const askMatchQuestion = async (matchId, question) => {
  const { data } = await apiClient.post(
    `/matches/${encodeURIComponent(matchId)}/ask`,
    { question }
  );
  return data;
};
