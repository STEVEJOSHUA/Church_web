import { useNavigate } from "react-router-dom";
import { AuthScreen } from "@/components/AuthScreen";

export default function AdminLogin() {
  const navigate = useNavigate();

  return (
    <AuthScreen
      portal="admin"
      title="Admin sign in"
      description="Sign in with your mobile number or email"
      redirectTo="/admin/dashboard"
      footer={
        <>
          <p>
            <button type="button" onClick={() => navigate("/volunteer/login")} className="font-medium text-primary hover:underline">
              Volunteer sign in
            </button>
          </p>
          <p>
            <span>Not an admin? </span>
            <button type="button" onClick={() => navigate("/user/login")} className="font-medium text-primary hover:underline">
              Member sign in
            </button>
          </p>
        </>
      }
    />
  );
}
