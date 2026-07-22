import React, { useState } from 'react';
import { Star, Send, X } from 'lucide-react';

interface ScoringModalProps {
  candidateId: number;
  candidateName: string;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (category: string, score: number, note: string) => Promise<void>;
}

const CATEGORIES = [
  'Technical Skill',
  'System Architecture',
  'Code Quality',
  'Culture Fit',
  'Communication & Leadership'
];

export const ScoringModal: React.FC<ScoringModalProps> = ({
  candidateName,
  isOpen,
  onClose,
  onSubmit
}) => {
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [score, setScore] = useState<number>(5);
  const [hoverScore, setHoverScore] = useState<number>(0);
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await onSubmit(category, score, note);
      setNote('');
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to submit score');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3>Score Candidate: <span className="highlight-text">{candidateName}</span></h3>
          <button className="btn-close" onClick={onClose}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="alert-error">{error}</div>}

          <div className="form-group">
            <label>Evaluation Category</label>
            <select 
              value={category} 
              onChange={(e) => setCategory(e.target.value)}
              className="form-control"
            >
              {CATEGORIES.map((cat, idx) => (
                <option key={idx} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Score Rating (1 to 5 Stars)</label>
            <div className="star-rating-picker">
              {[1, 2, 3, 4, 5].map((starVal) => (
                <button
                  type="button"
                  key={starVal}
                  className={`star-btn ${starVal <= (hoverScore || score) ? 'active' : ''}`}
                  onClick={() => setScore(starVal)}
                  onMouseEnter={() => setHoverScore(starVal)}
                  onMouseLeave={() => setHoverScore(0)}
                >
                  <Star size={28} />
                </button>
              ))}
              <span className="rating-num-badge">{score} / 5</span>
            </div>
          </div>

          <div className="form-group">
            <label>Reviewer Note (Optional)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add feedback notes or rationale for this score..."
              rows={3}
              className="form-control"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? (
                <span>Submitting...</span>
              ) : (
                <>
                  <Send size={16} />
                  <span>Submit Score</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
