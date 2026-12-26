import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { LoadingSpinner } from './LoadingSpinner';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'member';
  requireOrg?: boolean;
}

export function ProtectedRoute({
  children,
  requiredRole,
  requireOrg = true,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner label="Verifying session..." />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireOrg && !user.organizationId) {
    return <Navigate to="/waiting" replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return <Navigate to={user.organizationId ? '/chat' : '/waiting'} replace />;
  }

  return <>{children}</>;
}
