import { apiClient } from './client.js';

export const fetchMatches = async () => {
  const { data } = await apiClient.get('/matches');
  return data.matches ?? [];
};

export const fetchMatchDetail = async (matchId) => {
  const { data } = await apiClient.get(`/matches/${encodeURIComponent(matchId)}`);
  return data;
};

export const fetchBallsSince = async (matchId, since = 0, limit = 100) => {
  const { data } = await apiClient.get(
    `/matches/${encodeURIComponent(matchId)}/balls`,
    { params: { since, limit } }
  );
  return data;
};

export const simulateAdminBall = async (matchId, payload = {}) => {
  const { data } = await apiClient.post(
    `/matches/${encodeURIComponent(matchId)}/simulate`,
    payload
  );
  return data;
};
