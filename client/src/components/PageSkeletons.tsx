import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Bone({ className }: { className?: string }) {
  return <Skeleton className={cn("bg-muted", className)} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="rounded-xl border bg-card p-3 sm:p-6">
            <Bone className="h-3 w-24" />
            <Bone className="mt-3 h-8 w-16" />
            <Bone className="mt-2 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-xl border bg-card p-4 sm:p-6 lg:col-span-3">
          <Bone className="h-5 w-40" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Bone key={i} className="h-10 w-full" />
            ))}
          </div>
        </div>
        <div className="rounded-xl border bg-card p-4 sm:p-6 lg:col-span-2">
          <Bone className="h-5 w-32" />
          <div className="mt-4 space-y-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Bone key={i} className="h-12 w-full" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true">
      <Bone className="h-10 w-full" />
      {Array.from({ length: rows }, (_, i) => (
        <Bone key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Bone className="h-8 w-48" />
      <Bone className="h-10 w-full" />
      <Bone className="h-10 w-full" />
      <Bone className="h-24 w-full" />
      <Bone className="h-10 w-32" />
    </div>
  );
}

export function CardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-xl border bg-card p-4">
          <Bone className="h-5 w-1/2" />
          <Bone className="mt-3 h-4 w-full" />
          <Bone className="mt-2 h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}
