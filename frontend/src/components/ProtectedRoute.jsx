import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({ children, roles, loginOnRoleMismatch = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <div className="text-center py-20 text-gray-500">Loading...</div>;
  const roleMismatch = user && roles && !roles.includes(user.role);
  if (!user || (roleMismatch && loginOnRoleMismatch)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (roleMismatch) return <Navigate to="/" replace />;

  return children;
}
