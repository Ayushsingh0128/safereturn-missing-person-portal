import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import PublicHome from "./pages/PublicHome";
import ReportSighting from "./pages/ReportSighting";
import OfficerLogin from "./pages/OfficerLogin";
import Dashboard from "./pages/Dashboard";
import Cases from "./pages/Cases";
import CaseDetail from "./pages/CaseDetail";
import Sightings from "./pages/Sightings";
import VerifyMatches from "./pages/VerifyMatches";
import LiveScan from "./pages/LiveScan";
import CompareFaces from "./pages/CompareFaces";
import Analytics from "./pages/Analytics";
import { getToken } from "./lib/api";

function RequireAuth({ children }) {
  if (!getToken()) {
    return <Navigate to="/officer/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PublicHome />} />
        <Route path="/report-sighting" element={<ReportSighting />} />
        <Route path="/officer/login" element={<OfficerLogin />} />

        <Route
          path="/officer/dashboard"
          element={
            <RequireAuth>
              <Dashboard />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/cases"
          element={
            <RequireAuth>
              <Cases />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/cases/:id"
          element={
            <RequireAuth>
              <CaseDetail />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/sightings"
          element={
            <RequireAuth>
              <Sightings />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/verify-matches"
          element={
            <RequireAuth>
              <VerifyMatches />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/live-scan"
          element={
            <RequireAuth>
              <LiveScan />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/compare"
          element={
            <RequireAuth>
              <CompareFaces />
            </RequireAuth>
          }
        />
        <Route
          path="/officer/analytics"
          element={
            <RequireAuth>
              <Analytics />
            </RequireAuth>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
