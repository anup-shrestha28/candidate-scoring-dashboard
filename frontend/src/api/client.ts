import axios from 'axios';
import { AuthToken, Candidate, FilterParams, PaginatedCandidates, Score, User } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach JWT Bearer token automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('techkraft_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

export const authApi = {
  login: async (email: string, password: string): Promise<AuthToken> => {
    const response = await api.post<AuthToken>('/auth/login', { email, password });
    return response.data;
  },
  register: async (email: string, password: string, full_name?: string): Promise<User> => {
    const response = await api.post<User>('/auth/register', { email, password, full_name });
    return response.data;
  },
  getMe: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },
};

export const candidatesApi = {
  getCandidates: async (params: FilterParams): Promise<PaginatedCandidates> => {
    const queryParams = new URLSearchParams();
    if (params.status) queryParams.append('status', params.status);
    if (params.role_applied) queryParams.append('role_applied', params.role_applied);
    if (params.skill) queryParams.append('skill', params.skill);
    if (params.keyword) queryParams.append('keyword', params.keyword);
    queryParams.append('page', params.page.toString());
    queryParams.append('page_size', params.page_size.toString());

    const response = await api.get<PaginatedCandidates>(`/candidates?${queryParams.toString()}`);
    return response.data;
  },
  getCandidateById: async (id: number): Promise<Candidate> => {
    const response = await api.get<Candidate>(`/candidates/${id}`);
    return response.data;
  },
  submitScore: async (candidateId: number, category: string, score: number, note?: string): Promise<Score> => {
    const response = await api.post<Score>(`/candidates/${candidateId}/scores`, {
      category,
      score,
      note,
    });
    return response.data;
  },
  triggerAiSummary: async (candidateId: number): Promise<Candidate> => {
    const response = await api.post<Candidate>(`/candidates/${candidateId}/summary`);
    return response.data;
  },
  updateInternalNotes: async (candidateId: number, internal_notes: string): Promise<Candidate> => {
    const response = await api.patch<Candidate>(`/candidates/${candidateId}/internal-notes`, { internal_notes });
    return response.data;
  },
  softDeleteCandidate: async (candidateId: number): Promise<Candidate> => {
    const response = await api.delete<Candidate>(`/candidates/${candidateId}`);
    return response.data;
  },
};

export default api;
