import { apiClient } from './client.js';

export const submitPrediction = async (matchId, payload) => {
  const { data } = await apiClient.post(
    `/matches/${encodeURIComponent(matchId)}/predictions`,
    payload
  );
  return data;
};

export const fetchLeaderboard = async (matchId) => {
  const { data } = await apiClient.get(
    `/matches/${encodeURIComponent(matchId)}/leaderboard`
  );
  return data;
};

export const fetchMyPredictions = async (matchId) => {
  const { data } = await apiClient.get(
    `/matches/${encodeURIComponent(matchId)}/predictions/me`
  );
  return data;
};
