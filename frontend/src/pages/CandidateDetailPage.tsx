import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { candidatesApi } from '../api/client';
import { Candidate } from '../types';
import { ScoringModal } from '../components/ScoringModal';
import { AISummaryBox } from '../components/AISummaryBox';
import { AdminNotesPanel } from '../components/AdminNotesPanel';
import { ArrowLeft, Star, PlusCircle, Trash2, Mail, Briefcase, Calendar, Shield, UserCheck, Loader2, AlertTriangle, X } from 'lucide-react';

interface CandidateDetailPageProps {
  candidateId: number;
  onBack: () => void;
}

export const CandidateDetailPage: React.FC<CandidateDetailPageProps> = ({ candidateId, onBack }) => {
  const { user } = useAuth();
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isScoreModalOpen, setIsScoreModalOpen] = useState<boolean>(false);
  const [deleteConfirm, setDeleteConfirm] = useState<boolean>(false);

  const fetchCandidateDetail = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await candidatesApi.getCandidateById(candidateId);
      setCandidate(data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch candidate details');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidateDetail();
  }, [candidateId]);

  const handleScoreSubmit = async (category: string, score: number, note: string) => {
    await candidatesApi.submitScore(candidateId, category, score, note);
    await fetchCandidateDetail();
  };

  const handleGenerateAiSummary = async (id: number) => {
    const updated = await candidatesApi.triggerAiSummary(id);
    setCandidate(updated);
  };

  const handleSaveInternalNotes = async (id: number, notes: string) => {
    const updated = await candidatesApi.updateInternalNotes(id, notes);
    setCandidate(updated);
  };

  const handleSoftDelete = async () => {
    if (!candidate) return;
    try {
      await candidatesApi.softDeleteCandidate(candidate.id);
      await fetchCandidateDetail();
      setDeleteConfirm(false);
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to soft delete candidate');
    }
  };

  if (isLoading) {
    return (
      <div className="page-container loading-state">
        <Loader2 className="spinner-large" size={36} />
        <p>Loading candidate detail profile...</p>
      </div>
    );
  }

  if (error || !candidate) {
    return (
      <div className="page-container">
        <button className="btn-back" onClick={onBack}>
          <ArrowLeft size={16} /> Back to List
        </button>
        <div className="alert-error" style={{ marginTop: '20px' }}>
          {error || 'Candidate profile not found'}
        </div>
      </div>
    );
  }

  const scores = candidate.scores || [];
  const avgScore = scores.length > 0
    ? (scores.reduce((acc, s) => acc + s.score, 0) / scores.length).toFixed(1)
    : null;

  return (
    <div className="page-container">
      {/* NAVIGATION BACK BUTTON */}
      <div className="detail-top-nav">
        <button className="btn-back" onClick={onBack}>
          <ArrowLeft size={16} /> Back to Candidate List
        </button>

        {user?.role === 'admin' && candidate.status !== 'archived' && (
          <div className="admin-actions">
            <button className="btn-soft-delete" onClick={() => setDeleteConfirm(true)}>
              <Trash2 size={16} /> Soft Delete Candidate
            </button>
          </div>
        )}
      </div>

      {/* CANDIDATE PROFILE HEADER CARD */}
      <div className="candidate-detail-card">
        <div className="detail-header">
          <div>
            <h1 className="candidate-title-name">{candidate.name}</h1>
            <div className="detail-meta-list">
              <span className="meta-badge"><Briefcase size={16} /> {candidate.role_applied}</span>
              <span className="meta-badge"><Mail size={16} /> {candidate.email}</span>
              <span className="meta-badge"><Calendar size={16} /> Added {new Date(candidate.created_at).toLocaleDateString()}</span>
            </div>
          </div>

          <div className="status-score-box">
            <span className={`status-badge-lg status-${candidate.status}`}>
              {candidate.status.toUpperCase()}
            </span>
            {avgScore && (
              <div className="avg-rating-pill">
                <Star size={18} fill="#f59e0b" color="#f59e0b" />
                <span><strong>{avgScore}</strong> / 5.0</span>
              </div>
            )}
          </div>
        </div>

        <div className="skills-section">
          <h4>Technical Skills & Competencies</h4>
          <div className="skills-container">
            {candidate.skills.map((skill, idx) => (
              <span key={idx} className="skill-pill-lg">{skill}</span>
            ))}
          </div>
        </div>
      </div>

      {/* TWO COLUMN GRID FOR SCORES & AI SUMMARY */}
      <div className="detail-grid">
        {/* LEFT COLUMN: SCORES & SCORING FORM */}
        <div className="grid-column">
          <div className="section-card">
            <div className="section-header">
              <div>
                <h3>Candidate Scores ({scores.length})</h3>
                <p className="section-subtitle">
                  {user?.role === 'admin' ? (
                    <span className="badge-scope"><Shield size={12} /> Admin View: Showing all scores from all reviewers</span>
                  ) : (
                    <span className="badge-scope"><UserCheck size={12} /> Reviewer View: Showing only your scores</span>
                  )}
                </p>
              </div>

              <button className="btn-add-score" onClick={() => setIsScoreModalOpen(true)}>
                <PlusCircle size={16} /> Add Score
              </button>
            </div>

            {scores.length > 0 ? (
              <div className="scores-list">
                {scores.map((s) => (
                  <div key={s.id} className="score-item">
                    <div className="score-item-header">
                      <span className="score-category">{s.category}</span>
                      <div className="score-badge">
                        <Star size={14} fill="#f59e0b" color="#f59e0b" />
                        <span><strong>{s.score}</strong> / 5</span>
                      </div>
                    </div>

                    {s.reviewer_name && (
                      <div className="reviewer-name-tag">By Reviewer: {s.reviewer_name}</div>
                    )}

                    {s.note && <p className="score-note">"{s.note}"</p>}
                    <span className="score-date">{new Date(s.created_at).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-scores">
                <p>No scores submitted yet for this candidate.</p>
                <button className="btn-primary" onClick={() => setIsScoreModalOpen(true)}>
                  Submit First Score
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: AI SUMMARY & ADMIN INTERNAL NOTES */}
        <div className="grid-column">
          {/* AI SUMMARY BOX */}
          <AISummaryBox
            candidateId={candidate.id}
            aiSummary={candidate.ai_summary}
            onGenerate={handleGenerateAiSummary}
          />

          {/* ADMIN INTERNAL NOTES PANEL */}
          <AdminNotesPanel
            candidateId={candidate.id}
            initialNotes={candidate.internal_notes}
            isAdmin={user?.role === 'admin'}
            onSaveNotes={handleSaveInternalNotes}
          />
        </div>
      </div>

      {/* SCORING MODAL */}
      <ScoringModal
        candidateId={candidate.id}
        candidateName={candidate.name}
        isOpen={isScoreModalOpen}
        onClose={() => setIsScoreModalOpen(false)}
        onSubmit={handleScoreSubmit}
      />

      {/* SOFT DELETE CONFIRMATION POPUP MODAL */}
      {deleteConfirm && (
        <div className="modal-overlay">
          <div className="modal-content modal-delete-confirm">
            <div className="modal-header">
              <div className="delete-modal-title">
                <AlertTriangle className="text-red" size={22} />
                <h3>Confirm Candidate Archival</h3>
              </div>
              <button className="btn-close" onClick={() => setDeleteConfirm(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <p className="delete-confirm-text">
                Are you sure you want to soft-delete <strong>{candidate.name}</strong>?
              </p>
              <div className="delete-notice-box">
                <p><strong>Note:</strong> In compliance with system policy, candidate status will be updated to <code>ARCHIVED</code> (soft-delete). Records are preserved for audit purposes and never hard-deleted.</p>
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn-secondary" onClick={() => setDeleteConfirm(false)}>
                Cancel
              </button>
              <button className="btn-danger" onClick={handleSoftDelete}>
                <Trash2 size={16} /> Yes, Archive Candidate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
