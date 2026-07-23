import React, { useState, useEffect } from 'react';
import { candidatesApi } from '../api/client';
import { FilterParams, PaginatedCandidates } from '../types';
import { CandidateCard } from '../components/CandidateCard';
import { AddCandidateModal } from '../components/AddCandidateModal';
import { Search, Filter, RotateCcw, ChevronLeft, ChevronRight, Users, Loader2, UserPlus } from 'lucide-react';

interface CandidateListPageProps {
  onSelectCandidate: (id: number) => void;
}

export const CandidateListPage: React.FC<CandidateListPageProps> = ({ onSelectCandidate }) => {
  const [filters, setFilters] = useState<FilterParams>({
    status: '',
    role_applied: '',
    skill: '',
    keyword: '',
    page: 1,
    page_size: 20,
  });

  const [data, setData] = useState<PaginatedCandidates | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);

  const fetchCandidates = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await candidatesApi.getCandidates(filters);
      setData(result);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load candidates list');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, [filters.page, filters.page_size, filters.status]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilters((prev) => ({ ...prev, page: 1 }));
    fetchCandidates();
  };

  const handleReset = () => {
    setFilters({
      status: '',
      role_applied: '',
      skill: '',
      keyword: '',
      page: 1,
      page_size: 20,
    });
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Candidate Dashboard</h2>
          <p className="page-subtitle">Manage candidate assessments, reviews, and scoring workflows</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <button className="btn-primary" onClick={() => setIsAddModalOpen(true)}>
            <UserPlus size={16} /> Add Candidate
          </button>
          {data && (
            <div className="total-count-badge">
              <Users size={16} />
              <span>{data.total} Total Candidates</span>
            </div>
          )}
        </div>
      </div>

      {/* FILTER CONTROLS BAR */}
      <form onSubmit={handleSearchSubmit} className="filter-bar">
        <div className="filter-grid">
          <div className="filter-item">
            <label><Search size={14} /> Search Keyword</label>
            <input
              type="text"
              placeholder="Candidate name or email..."
              value={filters.keyword}
              onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
              className="form-control"
            />
          </div>

          <div className="filter-item">
            <label><Filter size={14} /> Candidate Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })}
              className="form-control"
            >
              <option value="">All Statuses (Active)</option>
              <option value="new">New</option>
              <option value="reviewed">Reviewed</option>
              <option value="hired">Hired</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived (Soft Deleted)</option>
            </select>
          </div>

          <div className="filter-item">
            <label>Role Applied</label>
            <input
              type="text"
              placeholder="e.g. Full-Stack Engineer"
              value={filters.role_applied}
              onChange={(e) => setFilters({ ...filters, role_applied: e.target.value })}
              className="form-control"
            />
          </div>

          <div className="filter-item">
            <label>Skill Keyword</label>
            <input
              type="text"
              placeholder="e.g. Python, React"
              value={filters.skill}
              onChange={(e) => setFilters({ ...filters, skill: e.target.value })}
              className="form-control"
            />
          </div>
        </div>

        <div className="filter-actions">
          <button type="submit" className="btn-filter-apply">
            <Search size={16} /> Filter Results
          </button>
          <button type="button" className="btn-filter-reset" onClick={handleReset}>
            <RotateCcw size={16} /> Reset
          </button>
        </div>
      </form>

      {/* CANDIDATE CARDS LIST */}
      {isLoading ? (
        <div className="loading-state">
          <Loader2 className="spinner-large" size={36} />
          <p>Loading candidate assessments...</p>
        </div>
      ) : error ? (
        <div className="alert-error">{error}</div>
      ) : data && data.items.length > 0 ? (
        <>
          <div className="candidates-grid">
            {data.items.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                onSelect={onSelectCandidate}
              />
            ))}
          </div>

          {/* PAGINATION BAR */}
          <div className="pagination-bar">
            <div className="pagination-info">
              Showing page <strong>{data.page}</strong> of <strong>{data.total_pages}</strong> ({data.total} total items)
            </div>

            <div className="pagination-controls">
              <button
                className="btn-page"
                disabled={data.page <= 1}
                onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
              >
                <ChevronLeft size={16} /> Previous
              </button>

              <span className="page-number-display">Page {data.page}</span>

              <button
                className="btn-page"
                disabled={data.page >= data.total_pages}
                onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
              >
                Next <ChevronRight size={16} />
              </button>
            </div>

            <div className="page-size-selector">
              <span>Page size:</span>
              <select
                value={filters.page_size}
                onChange={(e) => setFilters({ ...filters, page_size: Number(e.target.value), page: 1 })}
                className="form-control-sm"
              >
                <option value={10}>10</option>
                <option value={20}>20 (Default)</option>
                <option value={50}>50 (Max)</option>
              </select>
            </div>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p>No candidates found matching the selected filters.</p>
          <button className="btn-secondary" onClick={handleReset}>Clear All Filters</button>
        </div>
      )}

      {/* ADD CANDIDATE MODAL */}
      <AddCandidateModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCandidateCreated={fetchCandidates}
      />
    </div>
  );
};
