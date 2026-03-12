import api from './api';

export const getBooks = async () => {
  const response = await api.get('/books');
  return response.data;
};

export const getBookToc = async (bookId: string) => {
  const response = await api.get(`/books/${bookId}/toc`);
  return response.data;
};

export const getSubheadingDetail = async (subheadingId: string) => {
  const response = await api.get(`/subheadings/${subheadingId}`);
  return response.data;
};
