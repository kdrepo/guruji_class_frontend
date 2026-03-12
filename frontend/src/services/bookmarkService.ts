import api from './api';

export const getBookmarks = async () => {
  const response = await api.get('/bookmarks');
  return response.data;
};

export const addBookmark = async (lectureId: string, note?: string) => {
  const response = await api.post('/bookmarks', { lecture_id: lectureId, note });
  return response.data;
};

export const deleteBookmark = async (bookmarkId: string) => {
  await api.delete(`/bookmarks/${bookmarkId}`);
};
