// src/Components/ProtectedRoute.jsx
import { Navigate } from "react-router-dom";
import { useAuth } from "../Contexts/AuthContext";
import PageLoader from "../Components/Loaders/PageLoader";

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return (
      <>
        <PageLoader />
        <Navigate to="/login" replace />
      </>
    );
  }

  return children;
};

export default ProtectedRoute;
