import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './features/auth/LoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { InteractiveMapPage } from './features/map/InteractiveMapPage';
import { DatasetCataloguePage } from './features/datasets/DatasetCataloguePage';
import { RecordsPage } from './features/records/RecordsPage';
import { ReviewQueuePage } from './features/review/ReviewQueuePage';
import { MatchingPage } from './features/matching/MatchingPage';
import { QualityPage } from './features/quality/QualityPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { ExportsPage } from './features/exports/ExportsPage';
import { AdminPage } from './features/admin/AdminPage';
import { BhoomiValidationPage } from './features/bhoomi/BhoomiValidationPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode; requiredPerm?: string }> = ({
  children,
  requiredPerm,
}) => {
  const { user, token, isLoading, hasPermission } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 text-xs">
        <div className="flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <span>Authenticating session...</span>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (requiredPerm && !hasPermission(requiredPerm)) {
    return (
      <div className="p-8 text-center text-xs space-y-2">
        <h3 className="text-base font-bold text-red-600 dark:text-red-400">Access Restricted</h3>
        <p className="text-slate-600 dark:text-slate-400">Your assigned role does not have the '{requiredPerm}' capability.</p>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute requiredPerm="dashboard:view">
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/map"
            element={
              <ProtectedRoute requiredPerm="map:view">
                <InteractiveMapPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/records"
            element={
              <ProtectedRoute requiredPerm="parcel:view">
                <RecordsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/bhoomi-validation"
            element={
              <ProtectedRoute requiredPerm="parcel:view">
                <BhoomiValidationPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/review"
            element={
              <ProtectedRoute requiredPerm="change:submit">
                <ReviewQueuePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/matching"
            element={
              <ProtectedRoute requiredPerm="matching:view">
                <MatchingPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/datasets"
            element={
              <ProtectedRoute requiredPerm="dataset:view">
                <DatasetCataloguePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/quality"
            element={
              <ProtectedRoute requiredPerm="issue:view">
                <QualityPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/reports"
            element={
              <ProtectedRoute requiredPerm="report:view">
                <ReportsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/exports"
            element={
              <ProtectedRoute requiredPerm="export:view">
                <ExportsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin"
            element={
              <ProtectedRoute requiredPerm="user:manage">
                <AdminPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
