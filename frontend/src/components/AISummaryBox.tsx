import React, { useState } from 'react';
import { Sparkles, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';

interface AISummaryBoxProps {
  candidateId: number;
  aiSummary: string | null | undefined;
  onGenerate: (candidateId: number) => Promise<void>;
}

export const AISummaryBox: React.FC<AISummaryBoxProps> = ({ candidateId, aiSummary, onGenerate }) => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await onGenerate(candidateId);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to generate AI summary. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="ai-summary-box">
      <div className="summary-header">
        <div className="summary-title">
          <Sparkles className="sparkles-icon" size={20} />
          <h3>AI-Assisted Candidate Summary</h3>
        </div>
        <button 
          className="btn-ai-trigger" 
          onClick={handleGenerate} 
          disabled={isLoading}
        >
          {isLoading ? (
            <>
              <Loader2 className="spinner-icon" size={16} />
              <span>Generating...</span>
            </>
          ) : (
            <>
              <RefreshCw size={16} />
              <span>{aiSummary ? 'Regenerate Summary' : 'Generate Summary'}</span>
            </>
          )}
        </button>
      </div>

      <div className="summary-content">
        {isLoading ? (
          <div className="ai-loading-state">
            <Loader2 className="spinner-large" size={32} />
            <p className="loading-text">Simulating LLM inference pipeline (2s delay)...</p>
            <div className="skeleton-line width-100"></div>
            <div className="skeleton-line width-80"></div>
          </div>
        ) : error ? (
          <div className="ai-error-state">
            <AlertTriangle className="error-icon" size={24} />
            <div>
              <p className="error-title">AI Summary Request Failed</p>
              <p className="error-message">{error}</p>
            </div>
          </div>
        ) : aiSummary ? (
          <div className="summary-text-container">
            <p className="summary-text">{aiSummary}</p>
          </div>
        ) : (
          <div className="summary-placeholder">
            <p>No AI summary generated yet for this candidate. Click <strong>Generate Summary</strong> to trigger mock LLM evaluation.</p>
          </div>
        )}
      </div>
    </div>
  );
};
