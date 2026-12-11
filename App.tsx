import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { AppShell } from './components/layout/AppShell';
import { Loader } from './components/feedback/Feedback';
import { Login } from './features/auth/Login';
import { Dashboard } from './features/dashboard/Dashboard';
import { CaseList } from './features/cases/CaseList';
import { CaseDetailPage } from './features/cases/CaseDetailPage';
import { Exceptions } from './features/cases/Exceptions';
import { Pendency } from './features/reports/Pendency';
import { Imports, Rates, Users } from './features/admin/Admin';
import type { RoleKey } from './types/api';

function Protected({ children, roles }: { children: React.ReactNode; roles?: RoleKey[] }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><AppShell /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="cases/:type/:queue" element={<CaseList />} />
        <Route path="case/:id" element={<CaseDetailPage />} />
        <Route path="exceptions" element={<Protected roles={['sao', 'go', 'admin']}><Exceptions /></Protected>} />
        <Route path="reports/pendency" element={<Protected roles={['deo', 'aao', 'sao', 'go', 'admin']}><Pendency /></Protected>} />
        <Route path="admin/users" element={<Protected roles={['admin']}><Users /></Protected>} />
        <Route path="admin/rates" element={<Protected roles={['admin']}><Rates /></Protected>} />
        <Route path="admin/imports" element={<Protected roles={['admin']}><Imports /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
