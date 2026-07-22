import React from 'react';
import { Candidate } from '../types';
import { Star, ChevronRight, Briefcase, Mail } from 'lucide-react';

interface CandidateCardProps {
  candidate: Candidate;
  onSelect: (id: number) => void;
}

export const CandidateCard: React.FC<CandidateCardProps> = ({ candidate, onSelect }) => {
  // Calculate average score if scores exist
  const scores = candidate.scores || [];
  const avgScore = scores.length > 0 
    ? (scores.reduce((acc, s) => acc + s.score, 0) / scores.length).toFixed(1)
    : null;

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'new': return 'badge-status status-new';
      case 'reviewed': return 'badge-status status-reviewed';
      case 'hired': return 'badge-status status-hired';
      case 'rejected': return 'badge-status status-rejected';
      case 'archived': return 'badge-status status-archived';
      default: return 'badge-status';
    }
  };

  return (
    <div className="candidate-card" onClick={() => onSelect(candidate.id)}>
      <div className="card-header">
        <div>
          <h3 className="candidate-name">{candidate.name}</h3>
          <div className="card-meta">
            <span className="meta-item"><Briefcase size={14} /> {candidate.role_applied}</span>
            <span className="meta-item"><Mail size={14} /> {candidate.email}</span>
          </div>
        </div>
        <span className={getStatusBadgeClass(candidate.status)}>
          {candidate.status.toUpperCase()}
        </span>
      </div>

      <div className="card-body">
        <div className="skills-container">
          {candidate.skills.slice(0, 4).map((skill, idx) => (
            <span key={idx} className="skill-pill">{skill}</span>
          ))}
          {candidate.skills.length > 4 && (
            <span className="skill-pill pill-more">+{candidate.skills.length - 4} more</span>
          )}
        </div>
      </div>

      <div className="card-footer">
        <div className="score-summary">
          <Star className="star-icon" size={16} />
          {avgScore ? (
            <span className="score-text"><strong>{avgScore}</strong> / 5 ({scores.length} scores)</span>
          ) : (
            <span className="score-text text-muted">No scores yet</span>
          )}
        </div>
        <button className="btn-view-detail">
          <span>Review</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};
