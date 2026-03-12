import api from './api';

type SearchRequestParams = {
  q: string;
  books?: string;
  authors?: string;
  in_topics?: boolean;
  in_questions?: boolean;
  in_concepts?: boolean;
  in_summary?: boolean;
  in_book_text?: boolean;
  page?: number;
  limit?: number;
};

export const searchLectures = async (queryOrParams: string | SearchRequestParams) => {
  const params = typeof queryOrParams === 'string' ? { q: queryOrParams } : queryOrParams;
  const response = await api.get('/search', { params });
  return response.data;
};
