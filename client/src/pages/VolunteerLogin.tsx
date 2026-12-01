import { useNavigate } from "react-router-dom";
import { AuthScreen } from "@/components/AuthScreen";

export default function VolunteerLogin() {
  const navigate = useNavigate();

  return (
    <AuthScreen
      portal="volunteer"
      title="Volunteer sign in"
      description="Sign in to the areas you serve in"
      redirectTo="/volunteer/attendance"
      footer={
        <>
          <p>
            <button type="button" onClick={() => navigate("/admin/login")} className="font-medium text-primary hover:underline">
              Admin sign in
            </button>
          </p>
          <p>
            <button type="button" onClick={() => navigate("/user/login")} className="font-medium text-primary hover:underline">
              Member sign in
            </button>
          </p>
        </>
      }
    />
  );
}
