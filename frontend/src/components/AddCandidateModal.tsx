import React, { useState } from 'react';
import { UserPlus, X, Plus } from 'lucide-react';
import { candidatesApi } from '../api/client';

interface AddCandidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCandidateCreated: () => void;
}

export const AddCandidateModal: React.FC<AddCandidateModalProps> = ({
  isOpen,
  onClose,
  onCandidateCreated,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleApplied, setRoleApplied] = useState('Full-Stack Engineer');
  const [status, setStatus] = useState('new');
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>(['Python', 'React', 'FastAPI']);
  const [internalNotes, setInternalNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleAddSkill = () => {
    if (skillInput.trim() && !skills.includes(skillInput.trim())) {
      setSkills([...skills, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await candidatesApi.getCandidates({ page: 1, page_size: 1 }); // warm check
      const response = await fetch('http://localhost:8000/candidates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('techkraft_token')}`
        },
        body: JSON.stringify({
          name,
          email,
          role_applied: roleApplied,
          status,
          skills,
          internal_notes: internalNotes || null
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to create candidate');
      }

      onCandidateCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create candidate');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <h3><UserPlus size={20} className="text-blue" /> Add New Candidate Profile</h3>
          <button className="btn-close" onClick={onClose}><X size={20} /></button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {error && <div className="alert-error">{error}</div>}

          <div className="form-group">
            <label>Full Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sarah Connor"
              required
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Email Address *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sarah.connor@example.com"
              required
              className="form-control"
            />
          </div>

          <div className="form-group">
            <label>Role Applied *</label>
            <select
              value={roleApplied}
              onChange={(e) => setRoleApplied(e.target.value)}
              className="form-control"
            >
              <option value="Full-Stack Engineer">Full-Stack Engineer</option>
              <option value="Backend Engineer">Backend Engineer</option>
              <option value="Frontend Engineer">Frontend Engineer</option>
              <option value="DevOps / Cloud Engineer">DevOps / Cloud Engineer</option>
              <option value="QA Automation Engineer">QA Automation Engineer</option>
            </select>
          </div>

          <div className="form-group">
            <label>Initial Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="form-control"
            >
              <option value="new">New</option>
              <option value="reviewed">Reviewed</option>
              <option value="hired">Hired</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="form-group">
            <label>Skills & Tech Stack</label>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                placeholder="Add skill (e.g. Docker, TypeScript)"
                className="form-control"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddSkill(); } }}
              />
              <button type="button" className="btn-secondary" onClick={handleAddSkill}>
                <Plus size={16} /> Add
              </button>
            </div>
            <div className="skills-container" style={{ marginTop: '0.5rem' }}>
              {skills.map((skill, idx) => (
                <span key={idx} className="skill-pill" style={{ cursor: 'pointer' }} onClick={() => handleRemoveSkill(skill)}>
                  {skill} ×
                </span>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Internal Notes (Optional)</label>
            <textarea
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Initial screening observations..."
              rows={2}
              className="form-control"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Creating...' : 'Create Candidate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
