import { apiClient } from './client.js';

export const fetchChatMessages = async (matchId, limit = 50) => {
  const { data } = await apiClient.get(
    `/matches/${encodeURIComponent(matchId)}/chat`,
    { params: { limit } }
  );
  return data.messages ?? [];
};

export const sendChatMessage = async (matchId, message) => {
  const { data } = await apiClient.post(
    `/matches/${encodeURIComponent(matchId)}/chat`,
    { message }
  );
  return data;
};
