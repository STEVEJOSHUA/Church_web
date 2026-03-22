import { Navigate } from "react-router-dom";

const Index = () => {
  // Redirect to admin login (default entry point)
  return <Navigate to="/admin/login" replace />;
};

export default Index;
