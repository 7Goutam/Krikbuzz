import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MatchCentrePage } from './pages/MatchCentrePage.jsx';
import { MatchesListPage } from './pages/MatchesListPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-pitch-bg text-slate-100">
          <Navbar />
          <Routes>
            <Route path="/" element={<MatchCentrePage />} />
            <Route path="/matches" element={<MatchesListPage />} />
            <Route path="/matches/:id" element={<MatchCentrePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
