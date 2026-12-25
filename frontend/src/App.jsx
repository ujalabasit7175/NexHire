
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import LoginPage from './pages/LoginPage.jsx'
import JobsPage from './pages/JobsPage.jsx'
import JobFormPage from './pages/JobFormPage.jsx'
import JobDetailPage from './pages/JobDetailPage.jsx'
import ApplicationPage from './pages/ApplicationPage.jsx'
import ScreeningPage from './pages/ScreeningPage.jsx'
import CandidateScreeningPage from './pages/CandidateScreeningPage.jsx'
import FinalInterviewPage from './pages/FinalInterviewPage.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/candidate-screening/:token"
        element={<CandidateScreeningPage />}
      />

      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Navigate to="/jobs" replace />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/jobs/new" element={<JobFormPage />} />
        <Route path="/jobs/:jobId" element={<JobDetailPage />} />
        <Route path="/jobs/:jobId/edit" element={<JobFormPage />} />
        <Route path="/screening" element={<ScreeningPage />} />
        <Route path="/interviews" element={<FinalInterviewPage />} />
        <Route path="/applications/:applicationId" element={<ApplicationPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
