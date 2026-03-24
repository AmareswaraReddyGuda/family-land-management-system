import React, { useContext } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthContext } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage.jsx';
import CreateFamily from './pages/CreateFamily.jsx';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import MapViewer from './pages/MapViewer.jsx';
import MembersList from './pages/MembersList.jsx';
import JoinFamily from './pages/JoinFamily.jsx';
import ApprovalsDashboard from './pages/ApprovalsDashboard.jsx';
import ProfileSettings from './pages/ProfileSettings.jsx';
import AuditPipeline from './pages/AuditPipeline.jsx';
import LandDetails from './pages/LandDetails.jsx';

function ProtectedRoute({ children }) {
  const { user, requiresOnboarding } = useContext(AuthContext);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Strict tenant boundary enforcement: 
  // You cannot see the Dashboard if you don't belong to a family workspace.
  // Exception: Let them hit the /join route to accept an invite.
  if (requiresOnboarding && !window.location.pathname.startsWith('/join')) {
    return <Navigate to="/onboarding" replace />;
  }

  return children;
}

function OnboardingRoute({ children }) {
  const { user } = useContext(AuthContext);

  if (!user) return <Navigate to="/login" replace />;

  return children;
}

export default function App() {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'glass-toast',
          style: {
            background: 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: '#1f2937',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
            borderRadius: '0.75rem',
            padding: '16px',
          },
          success: { iconTheme: { primary: '#10b981', secondary: 'white' } },
          error: { iconTheme: { primary: '#ef4444', secondary: 'white' } },
        }}
      />
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route path="/onboarding" element={
          <OnboardingRoute>
            <CreateFamily />
          </OnboardingRoute>
        } />

        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Dashboard />} />
          <Route path="map" element={<MapViewer />} />
          <Route path="lands/:landId" element={<LandDetails />} />
          <Route path="audit" element={<AuditPipeline />} />
          <Route path="members" element={<MembersList />} />
          <Route path="approvals" element={<ApprovalsDashboard />} />
          <Route path="profile" element={<ProfileSettings />} />
        </Route>

        <Route path="/join" element={<JoinFamily />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
