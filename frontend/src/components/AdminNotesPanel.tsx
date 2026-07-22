import React, { useState, useEffect } from 'react';
import { Lock, Save, CheckCircle, ShieldAlert } from 'lucide-react';

interface AdminNotesPanelProps {
  candidateId: number;
  initialNotes: string | null | undefined;
  isAdmin: boolean;
  onSaveNotes: (candidateId: number, notes: string) => Promise<void>;
}

export const AdminNotesPanel: React.FC<AdminNotesPanelProps> = ({
  candidateId,
  initialNotes,
  isAdmin,
  onSaveNotes,
}) => {
  const [notes, setNotes] = useState<string>(initialNotes || '');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setNotes(initialNotes || '');
  }, [initialNotes]);

  if (!isAdmin) {
    return (
      <div className="admin-notes-panel restricted">
        <div className="restricted-content">
          <ShieldAlert className="restricted-icon" size={24} />
          <div>
            <h4>Internal Confidential Notes (Admin Only)</h4>
            <p>Your account has <strong>Reviewer</strong> role permissions. Internal recruitment notes are restricted to Admins.</p>
          </div>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);
    setSaveSuccess(false);
    try {
      await onSaveNotes(candidateId, notes);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update internal notes');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="admin-notes-panel">
      <div className="panel-header">
        <div className="panel-title">
          <Lock className="lock-icon" size={18} />
          <h3>Admin Internal Notes</h3>
        </div>
        <span className="badge-admin-only">CONFIDENTIAL</span>
      </div>

      <form onSubmit={handleSave} className="panel-form">
        {error && <div className="alert-error">{error}</div>}
        {saveSuccess && (
          <div className="alert-success">
            <CheckCircle size={16} />
            <span>Internal notes updated successfully!</span>
          </div>
        )}

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add confidential hiring team feedback, compensation details, or admin observations..."
          rows={4}
          className="form-control admin-textarea"
        />

        <div className="panel-actions">
          <button type="submit" className="btn-save-notes" disabled={isSaving}>
            <Save size={16} />
            <span>{isSaving ? 'Saving...' : 'Save Internal Notes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
