import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { usePermissions } from "../hooks/usePermissions";
import Spinner from "./Spinner";

// Guards a route. Optionally require admin, or a specific view permission.
export default function ProtectedRoute({ children, adminOnly = false, requireView }) {
  const { user, profile, loading } = useAuth();
  const { isAdmin, can } = usePermissions();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!user || !profile) return <Navigate to="/login" replace />;
  if (adminOnly && !isAdmin) return <Navigate to="/" replace />;
  if (requireView && !can(requireView, "view")) return <Navigate to="/" replace />;

  return children;
}
