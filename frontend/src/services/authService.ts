import api from './api';
import { useAuthStore } from '../store/authStore';

interface AuthResponse {
  access: string;
  refresh: string;
  user: any;
}

export const login = async (credentials: any): Promise<void> => {
  const response = await api.post<AuthResponse>('/auth/login', credentials);
  const { access, refresh, user } = response.data;
  useAuthStore.getState().setToken(access);
  useAuthStore.getState().setRefreshToken(refresh);
  useAuthStore.getState().setUser(user);
};

export const register = async (userData: any): Promise<void> => {
  const response = await api.post<AuthResponse>('/auth/register', userData);
  const { access, refresh, user } = response.data;
  useAuthStore.getState().setToken(access);
  useAuthStore.getState().setRefreshToken(refresh);
  useAuthStore.getState().setUser(user);
};

export const googleLogin = async (idToken: string): Promise<void> => {
  const response = await api.post<AuthResponse>('/auth/google', { id_token: idToken });
  const { access, refresh, user } = response.data;
  useAuthStore.getState().setToken(access);
  useAuthStore.getState().setRefreshToken(refresh);
  useAuthStore.getState().setUser(user);
};

export const logout = (): void => {
  useAuthStore.getState().logout();
};
