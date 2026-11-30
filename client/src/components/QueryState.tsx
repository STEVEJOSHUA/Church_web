import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LoadingScreen({ label = "Loading" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-4 bg-background">
      <div className="w-full max-w-xs space-y-4 text-center">
        <p className="font-display text-xl tracking-tight">{label}</p>
        <div className="h-0.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="church-loader-bar h-full w-1/3 rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  actionTo,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionTo?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
      <h3 className="font-display text-2xl tracking-tight">{title}</h3>
      {description && <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>}
      {actionLabel && actionTo && (
        <Link to={actionTo} className="mt-5 inline-block">
          <Button type="button">{actionLabel}</Button>
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <Button type="button" className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center shadow-md">
      <h3 className="font-display text-2xl tracking-tight">Something went wrong</h3>
      <p className="mt-2 text-sm text-muted-foreground">{message || "Please try again."}</p>
      {onRetry && (
        <Button type="button" className="mt-5" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

type QueryStateProps = {
  isLoading: boolean;
  isError?: boolean;
  isEmpty?: boolean;
  onRetry?: () => void;
  errorMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionLabel?: string;
  emptyActionTo?: string;
  onEmptyAction?: () => void;
  skeleton?: ReactNode;
  children: ReactNode;
};

export function QueryState({
  isLoading,
  isError,
  isEmpty,
  onRetry,
  errorMessage,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  emptyActionLabel,
  emptyActionTo,
  onEmptyAction,
  skeleton,
  children,
}: QueryStateProps) {
  if (isLoading) return <>{skeleton}</>;
  if (isError) return <ErrorState onRetry={onRetry} message={errorMessage} />;
  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        actionLabel={emptyActionLabel}
        actionTo={emptyActionTo}
        onAction={onEmptyAction}
      />
    );
  }
  return <>{children}</>;
}

export function QueryStateInline({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 py-16", className)}>
      <div className="h-0.5 w-40 overflow-hidden rounded-full bg-muted">
        <div className="church-loader-bar h-full w-1/3 rounded-full bg-primary" />
      </div>
    </div>
  );
}
