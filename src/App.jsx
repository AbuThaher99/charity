import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { isConfigured } from './lib/firebase';
import Layout from './components/Layout';
import { Spinner } from './components/ui';
import Login from './pages/Login';
import Settings from './pages/Settings';
import Users from './pages/Users';
import Persons from './pages/Persons';
import Records from './pages/Records';

export default function App() {
  const { user, profile, loading, isAdmin } = useAuth();

  // No Firebase config on this device yet -> only the setup page is available
  if (!isConfigured) {
    return (
      <Routes>
        <Route path="*" element={<Settings standalone />} />
      </Routes>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-brand-700">
        <Spinner className="h-10 w-10" />
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <Routes>
        {/* Credentials are already set: the setup page is never shown here */}
        <Route path="/setup" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/records" element={<Records />} />
        <Route path="/persons" element={<Persons />} />
        {isAdmin && <Route path="/users" element={<Users />} />}
        {isAdmin && <Route path="/settings" element={<Settings />} />}
        <Route path="*" element={<Navigate to="/records" replace />} />
      </Route>
    </Routes>
  );
}
