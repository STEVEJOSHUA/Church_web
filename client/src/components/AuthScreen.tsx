import { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Church, AlertCircle, ChevronLeft } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { FieldError } from "@/components/ui/field-error";
import { cn } from "@/lib/utils";
import { BrandBackdrop, LiquidMetalButton } from "@/components/effects/liquid-metal";
import { MorphText } from "@/components/effects/morph-text";
import { ThemeToggle } from "@/components/ThemeToggle";
import { InstallAppButton } from "@/components/AppControls";
import { useChurchName } from "@/hooks/useChurchName";
import { SiteFooter } from "@/components/SiteFooter";

type AuthScreenProps = {
  title: string;
  description: string;
  mobile: string;
  password: string;
  fieldErrors: Record<string, string>;
  serverError: string;
  loading: boolean;
  footer: ReactNode;
  onMobileChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
};

export function AuthScreen({
  title,
  description,
  mobile,
  password,
  fieldErrors,
  serverError,
  loading,
  footer,
  onMobileChange,
  onPasswordChange,
  onSubmit,
}: AuthScreenProps) {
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
            <form onSubmit={onSubmit} className="space-y-4">
              {serverError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}
              <div className="space-y-2">
                <Label htmlFor="mobile">Mobile or email</Label>
                <Input
                  id="mobile"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  inputMode="email"
                  placeholder="Mobile number or email"
                  value={mobile}
                  onChange={(e) => onMobileChange(e.target.value)}
                  className={cn(fieldErrors.mobile && "border-destructive")}
                />
                <FieldError message={fieldErrors.mobile} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  className={cn(fieldErrors.password && "border-destructive")}
                />
                <FieldError message={fieldErrors.password} />
              </div>
              <div className="flex justify-center pt-2">
                <LiquidMetalButton type="submit" disabled={loading} size="sm" className="sm:hidden">
                  {loading ? "Signing in..." : "Sign in"}
                </LiquidMetalButton>
                <LiquidMetalButton type="submit" disabled={loading} size="md" className="hidden sm:inline-flex">
                  {loading ? "Signing in..." : "Sign in"}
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
