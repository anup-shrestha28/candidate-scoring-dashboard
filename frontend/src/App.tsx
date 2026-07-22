import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { CandidateListPage } from './pages/CandidateListPage';
import { CandidateDetailPage } from './pages/CandidateDetailPage';
import { Loader2 } from 'lucide-react';

const DashboardContent: React.FC = () => {
  const { user, isLoading } = useAuth();
  const [selectedCandidateId, setSelectedCandidateId] = useState<number | null>(null);

  if (isLoading) {
    return (
      <div className="full-page-loading">
        <Loader2 className="spinner-large" size={42} />
        <p>Loading TechKraft Assessment Platform...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <div className="app-layout">
      <Navbar onNavigateHome={() => setSelectedCandidateId(null)} />
      <main className="main-content">
        {selectedCandidateId !== null ? (
          <CandidateDetailPage
            candidateId={selectedCandidateId}
            onBack={() => setSelectedCandidateId(null)}
          />
        ) : (
          <CandidateListPage
            onSelectCandidate={(id) => setSelectedCandidateId(id)}
          />
        )}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <DashboardContent />
    </AuthProvider>
  );
};

export default App;
