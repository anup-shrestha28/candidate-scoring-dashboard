import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, UserCheck, LogOut, Award } from 'lucide-react';

export const Navbar: React.FC<{ onNavigateHome: () => void }> = ({ onNavigateHome }) => {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand" onClick={onNavigateHome}>
          <Award className="brand-icon" />
          <span className="brand-text">TechKraft <span className="brand-accent">Recruit</span></span>
        </div>

        {user && (
          <div className="navbar-user">
            <div className="user-profile">
              <span className="user-email">{user.email}</span>
              <span className={`role-badge ${user.role === 'admin' ? 'role-admin' : 'role-reviewer'}`}>
                {user.role === 'admin' ? (
                  <>
                    <Shield className="role-icon" /> ADMIN
                  </>
                ) : (
                  <>
                    <UserCheck className="role-icon" /> REVIEWER
                  </>
                )}
              </span>
            </div>
            <button className="btn-logout" onClick={logout} title="Sign Out">
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
