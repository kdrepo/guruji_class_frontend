import api from './api';

export const getLectures = async (params?: any) => {
  const response = await api.get('/lectures', { params });
  return response.data;
};

export const getLectureDetails = async (lectureId: string) => {
  const response = await api.get(`/lectures/${lectureId}`);
  return response.data;
};

export const getLectureTopics = async (lectureId: string) => {
  const response = await api.get(`/lectures/${lectureId}/topics`);
  return response.data;
};

export const getLectureQuestions = async (lectureId: string) => {
  const response = await api.get(`/lectures/${lectureId}/questions`);
  return response.data;
};

export const getLectureChapters = async (lectureId: string) => {
  const response = await api.get(`/lectures/${lectureId}/chapters`);
  return response.data;
};
