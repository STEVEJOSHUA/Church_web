import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { loginFormSchema, validateWithFields, withoutFieldErrors } from "@/utils/formValidation";
import { AuthScreen } from "@/components/AuthScreen";

export default function AdminLogin() {
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    const v = validateWithFields(loginFormSchema, { mobile, password });
    if (v.ok === false) {
      setFieldErrors(v.fieldErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await login(v.data.mobile, v.data.password, "admin");
      navigate("/admin/dashboard");
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : "Invalid mobile, email, or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreen
      title="Admin sign in"
      description="Sign in with mobile number or email and password"
      mobile={mobile}
      password={password}
      fieldErrors={fieldErrors}
      serverError={serverError}
      loading={loading}
      onMobileChange={(value) => {
        setMobile(value);
        setFieldErrors((p) => withoutFieldErrors(p, "mobile"));
      }}
      onPasswordChange={(value) => {
        setPassword(value);
        setFieldErrors((p) => withoutFieldErrors(p, "password"));
      }}
      onSubmit={handleSubmit}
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
