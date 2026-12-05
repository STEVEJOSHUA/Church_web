import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Church, AlertCircle, ArrowRight, ChevronLeft, MailCheck, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { BrandBackdrop, LiquidMetalButton } from "@/components/effects/liquid-metal";
import { MorphText } from "@/components/effects/morph-text";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton } from "@/components/AppControls";
import { useChurchName } from "@/hooks/useChurchName";
import { SiteFooter } from "@/components/SiteFooter";
import { useAuth } from "@/hooks/useAuth";
import type { AuthPortal } from "@/context/AuthContext";
import { ApiError } from "@/api/client";
import { loginIdentifierSchema, otpCodeSchema, validateWithFields } from "@/utils/formValidation";

type AuthScreenProps = {
  portal: AuthPortal;
  title: string;
  description: string;
  redirectTo: string;
  footer: ReactNode;
};

const RESEND_SECONDS = 60;

const PORTAL_CARDS: Record<AuthPortal, { card: string; path: string }> = {
  admin: { card: "Church Office", path: "/admin/login" },
  volunteer: { card: "Volunteers", path: "/volunteer/login" },
  user: { card: "Members", path: "/user/login" },
};

/** Carried to the right sign-in card after a wrong-card refusal, so nothing has to be typed again. */
type HandOver = { identifier?: string; step?: "code"; method?: "code" | "password" };

export function AuthScreen({ portal, title, description, redirectTo, footer }: AuthScreenProps) {
  const { requestCode, verifyCode, passwordLogin } = useAuth();
  const navigate = useNavigate();
  const handOver = (useLocation().state || {}) as HandOver;
  const [step, setStep] = useState<"identify" | "code">(handOver.step === "code" && handOver.identifier ? "code" : "identify");
  const [identifier, setIdentifier] = useState(handOver.identifier || "");
  const [wrongCard, setWrongCard] = useState<AuthPortal | null>(null);
  const [code, setCode] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [serverError, setServerError] = useState("");
  const [info, setInfo] = useState(handOver.step === "code" && handOver.identifier ? "Enter the code you already received." : "");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [smsEnabled, setSmsEnabled] = useState(true);
  const [method, setMethod] = useState<"code" | "password">(handOver.method === "password" ? "password" : "code");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const isEmail = identifier.includes("@");

  const showError = (err: unknown, fallback: string) => {
    setServerError(err instanceof Error ? err.message : fallback);
    setWrongCard(err instanceof ApiError && err.portal && err.portal !== portal ? err.portal : null);
  };

  const goToRightCard = () => {
    if (!wrongCard) return;
    const state: HandOver = { identifier: identifier.trim(), method, ...(step === "code" ? { step: "code" } : {}) };
    navigate(PORTAL_CARDS[wrongCard].path, { state });
  };

  const send = async (channel?: "sms" | "email") => {
    setServerError("");
    setWrongCard(null);
    setLoading(true);
    try {
      const result = await requestCode(identifier.trim(), portal, channel);
      setSmsEnabled(result.smsEnabled);
      setInfo(channel === "email" ? "If this account has an email on file, we've sent the code there (check Spam too)." : result.message);
      setStep("code");
      setCode("");
      setCooldown(RESEND_SECONDS);
    } catch (err: unknown) {
      showError(err, "Could not send a code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const submitIdentifier = async (e: FormEvent) => {
    e.preventDefault();
    const v = validateWithFields(loginIdentifierSchema, { mobile: identifier });
    if (v.ok === false) {
      setFieldError(v.fieldErrors.mobile || "Enter a valid mobile number or email");
      return;
    }
    setFieldError("");
    if (method === "password") {
      await signInWithPassword();
      return;
    }
    await send();
  };

  const signInWithPassword = async () => {
    if (!password) {
      setFieldError("Enter your password");
      return;
    }
    setServerError("");
    setWrongCard(null);
    setLoading(true);
    try {
      const { temporary } = await passwordLogin(identifier.trim(), password, portal);
      if (temporary) {
        toast.info("You're using a temporary password. Choose your own from Change password in your account menu.", { duration: 8000 });
      }
      navigate(redirectTo);
    } catch (err: unknown) {
      showError(err, "Could not sign in. Please try again.");
      setPassword("");
    } finally {
      setLoading(false);
    }
  };

  const switchMethod = () => {
    setMethod((m) => (m === "code" ? "password" : "code"));
    setPassword("");
    setServerError("");
    setFieldError("");
  };

  const submitCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setServerError("");
    const parsed = otpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setFieldError("Enter the 6-digit code");
      return;
    }
    setFieldError("");
    setWrongCard(null);
    setLoading(true);
    try {
      await verifyCode(identifier.trim(), parsed.data, portal);
      navigate(redirectTo);
    } catch (err: unknown) {
      showError(err, "That code didn't work. Please try again.");
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  const startOver = () => {
    setStep("identify");
    setCode("");
    setInfo("");
    setServerError("");
    setFieldError("");
  };

  const submitLabel =
    step === "identify"
      ? method === "password"
        ? loading
          ? "Signing in..."
          : "Sign in"
        : loading
          ? "Sending code..."
          : "Send code"
      : loading
        ? "Signing in..."
        : "Verify and sign in";

  const churchName = useChurchName();
  return (
    <div className="relative min-h-dvh overflow-x-hidden overflow-y-auto">
      <BrandBackdrop />
      <div className="relative z-10 flex min-h-dvh flex-col items-center justify-start gap-3 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(3.25rem,calc(env(safe-area-inset-top)+2.5rem))] sm:justify-center sm:gap-8">
        <Link
          to="/"
          className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] inline-flex h-10 items-center gap-1 rounded-md px-2 text-sm font-medium text-white/90 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <ChevronLeft className="h-4 w-4" />
          All portals
        </Link>
        <div className="absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex items-center text-white [&_button:hover]:bg-white/10 [&_button]:text-white">
          <InstallAppButton />
          <ThemeToggle />
        </div>
        <div className="text-center sm:hidden">
          <p className="font-display text-3xl font-bold text-white">Gather</p>
          <p className="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/70">One church. One family.</p>
        </div>
        <div className="hidden sm:block">
          <MorphText
            words={["Gather", "Serve", "Belong"]}
            subtext="One church. One family."
            textClassName="text-6xl text-white"
          />
        </div>
        <Card className="w-full max-w-md border-white/20 bg-white/90 shadow-2xl backdrop-blur-md dark:bg-black/80">
          <CardHeader className="space-y-1 px-4 pb-3 pt-5 text-center sm:p-6">
            <div className="mb-2 flex justify-center sm:mb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 sm:h-16 sm:w-16">
                <Church className="h-6 w-6 text-primary sm:h-8 sm:w-8" />
              </div>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-400">{churchName}</p>
            <CardTitle className="font-display text-xl sm:text-2xl">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="px-4 pb-5 sm:p-6 sm:pt-0">
            <form onSubmit={step === "identify" ? submitIdentifier : submitCode} className="space-y-4" noValidate>
              {serverError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {serverError}
                    {wrongCard && (
                      <button
                        type="button"
                        onClick={goToRightCard}
                        className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Go to {PORTAL_CARDS[wrongCard].card} sign-in
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </AlertDescription>
                </Alert>
              )}
              {step === "identify" ? (
                <div className="space-y-2">
                  <Label htmlFor="signin-identifier">Mobile or email</Label>
                  <Input
                    id="signin-identifier"
                    name={`${portal}-signin`}
                    type="text"
                    autoComplete={method === "password" ? "username" : "off"}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    inputMode="email"
                    placeholder="Mobile number or email"
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setFieldError("");
                    }}
                    className={cn(fieldError && "border-destructive")}
                  />
                  {method === "password" ? (
                    <div className="space-y-2 pt-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            setFieldError("");
                          }}
                          className={cn("pr-10", fieldError && !password && "border-destructive")}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground hover:text-foreground"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  ) : null}
                  <FieldError message={fieldError} />
                  <p className="text-xs text-muted-foreground">
                    {method === "password"
                      ? "Forgot your password? Sign in with a one-time code instead, or ask the church office."
                      : "We'll send you a one-time sign-in code. No password needed."}
                  </p>
                  <div className="text-center">
                    <button type="button" onClick={switchMethod} className="text-sm font-medium text-primary hover:underline">
                      {method === "password" ? "Use a one-time code instead" : "Sign in with a password instead"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {info && (
                    <div className="flex items-start gap-2 rounded-md bg-primary/5 p-3 text-sm text-foreground" role="status">
                      <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>
                        {info} Code for <strong className="break-all">{identifier.trim()}</strong>. It expires in 5 minutes.
                      </span>
                    </div>
                  )}
                  <Label htmlFor="otp-code" className="block text-center">One-time code</Label>
                  <div className="flex justify-center">
                    <InputOTP
                      id="otp-code"
                      aria-label="One-time code"
                      maxLength={6}
                      inputMode="numeric"
                      pattern="^[0-9]*$"
                      autoComplete="one-time-code"
                      autoFocus
                      value={code}
                      onChange={(value) => {
                        setCode(value);
                        setFieldError("");
                      }}
                    >
                      <InputOTPGroup>
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                          <InputOTPSlot key={i} index={i} className="h-11 w-10 text-lg sm:h-12 sm:w-11" />
                        ))}
                      </InputOTPGroup>
                    </InputOTP>
                  </div>
                  <FieldError message={fieldError} />
                  <div className="flex flex-col items-center gap-1 text-sm">
                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={() => send()}
                      className="font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                    >
                      {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
                    </button>
                    {!isEmail && smsEnabled && (
                      <button
                        type="button"
                        disabled={cooldown > 0 || loading}
                        onClick={() => send("email")}
                        className="font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
                      >
                        Send the code to my email instead
                      </button>
                    )}
                    <button type="button" onClick={startOver} className="text-muted-foreground hover:text-foreground hover:underline">
                      Use a different mobile or email
                    </button>
                  </div>
                </div>
              )}
              <div className="flex justify-center pt-2">
                <LiquidMetalButton type="submit" disabled={loading} size="sm" className="sm:hidden">
                  {submitLabel}
                </LiquidMetalButton>
                <LiquidMetalButton type="submit" disabled={loading} size="md" className="hidden sm:inline-flex">
                  {submitLabel}
                </LiquidMetalButton>
              </div>
              <div className="mt-4 space-y-1 text-center text-sm text-muted-foreground">{footer}</div>
              <p className="text-center text-xs leading-5 text-muted-foreground">
                By signing in you agree to the{" "}
                <Link to="/terms" className="font-medium text-foreground underline-offset-4 hover:underline">Terms of Use</Link> and{" "}
                <Link to="/privacy" className="font-medium text-foreground underline-offset-4 hover:underline">Privacy Policy</Link>.
              </p>
            </form>
          </CardContent>
        </Card>
        <SiteFooter tone="inverse" className="mt-auto" />
      </div>
    </div>
  );
}
