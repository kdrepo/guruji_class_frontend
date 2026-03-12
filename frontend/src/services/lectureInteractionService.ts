import api from './api';

export const reportLecture = async (lectureId: string, reason: string) => {
  const response = await api.post(`/lectures/${lectureId}/report`, { reason_text: reason });
  return response.data;
};
