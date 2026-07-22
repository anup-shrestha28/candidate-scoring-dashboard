export type UserRole = 'reviewer' | 'admin';

export type CandidateStatus = 'new' | 'reviewed' | 'hired' | 'rejected' | 'archived';

export interface User {
  id: number;
  email: string;
  full_name: string | null;
  role: UserRole;
  created_at: string;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Score {
  id: number;
  candidate_id: number;
  category: string;
  score: number; // 1 to 5
  reviewer_id: number;
  reviewer_name?: string | null;
  note?: string | null;
  created_at: string;
}

export interface Candidate {
  id: number;
  name: string;
  email: string;
  role_applied: string;
  status: CandidateStatus;
  skills: string[];
  internal_notes?: string | null;
  ai_summary?: string | null;
  created_at: string;
  deleted_at?: string | null;
  scores: Score[];
}

export interface PaginatedCandidates {
  items: Candidate[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FilterParams {
  status?: string;
  role_applied?: string;
  skill?: string;
  keyword?: string;
  page: number;
  page_size: number;
}
