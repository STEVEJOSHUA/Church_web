import { useNavigate } from "react-router-dom";
import { AuthScreen } from "@/components/AuthScreen";

export default function UserLogin() {
  const navigate = useNavigate();

  return (
    <AuthScreen
      portal="user"
      title="Member sign in"
      description="Sign in with your mobile number or email"
      redirectTo="/user/dashboard"
      footer={
        <p>
          <span>Admin? </span>
          <button type="button" onClick={() => navigate("/admin/login")} className="font-medium text-primary hover:underline">
            Login as Admin
          </button>
        </p>
      }
    />
  );
}
