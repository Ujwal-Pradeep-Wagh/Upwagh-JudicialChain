// frontend/src/App.jsx
import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Web3Provider }   from "./context/Web3Context";
import { AuthProvider }   from "./context/AuthContext";
import { ToastProvider }  from "./context/ToastContext";
import ProtectedRoute     from "./components/common/ProtectedRoute";
import LoadingSpinner     from "./components/common/LoadingSpinner";
import Navbar             from "./components/common/Navbar";
import "./styles/globals.css";

// Lazy-loaded pages
const Login          = lazy(() => import("./pages/Login"));
const Dashboard      = lazy(() => import("./pages/Dashboard"));
const FileCasePage   = lazy(() => import("./pages/FileCasePage"));
const CaseDetailPage = lazy(() => import("./pages/CaseDetailPage"));
const CaseListPage   = lazy(() => import("./pages/CaseListPage"));
const HearingPage    = lazy(() => import("./pages/HearingPage"));
const AuditPage      = lazy(() => import("./pages/AuditPage"));
const PublicViewPage = lazy(() => import("./pages/PublicViewPage"));
const DAOPage        = lazy(() => import("./pages/DAOPage"));
const NotFound       = lazy(() => import("./pages/NotFound"));

function App() {
  return (
    <BrowserRouter>
      <Web3Provider>
        <AuthProvider>
          <ToastProvider>
            <div className="app-container">
              <Navbar />
              <main className="main-content">
                <Suspense fallback={<LoadingSpinner fullPage />}>
                  <Routes>
                    {/* Public */}
                    <Route path="/login"  element={<Login />} />
                    <Route path="/public" element={<PublicViewPage />} />

                    {/* Authenticated */}
                    <Route element={<ProtectedRoute />}>
                      <Route path="/"               element={<Dashboard />} />
                      <Route path="/cases"           element={<CaseListPage />} />
                      <Route path="/cases/file"      element={
                        <ProtectedRoute roles={["lawyer", "clerk"]}>
                          <FileCasePage />
                        </ProtectedRoute>
                      } />
                      <Route path="/cases/:caseId"   element={<CaseDetailPage />} />
                      <Route path="/cases/:caseId/hearing/new" element={
                        <ProtectedRoute roles={["judge", "clerk"]}>
                          <HearingPage />
                        </ProtectedRoute>
                      } />
                      <Route path="/cases/:caseId/audit" element={
                        <ProtectedRoute roles={["judge", "clerk", "auditor", "admin"]}>
                          <AuditPage />
                        </ProtectedRoute>
                      } />
                      <Route path="/dao" element={
                        <ProtectedRoute roles={["admin", "voter"]}>
                          <DAOPage />
                        </ProtectedRoute>
                      } />
                    </Route>

                    {/* Fallback */}
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </main>
            </div>
          </ToastProvider>
        </AuthProvider>
      </Web3Provider>
    </BrowserRouter>
  );
}

export default App;
