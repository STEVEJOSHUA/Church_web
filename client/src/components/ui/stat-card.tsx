import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import StatsCounter from "@/components/effects/stats-counter";

interface StatCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  variant?: "default" | "primary" | "secondary" | "success" | "warning";
  className?: string;
}

const variants = {
  default: "bg-card",
  primary: "bg-primary text-primary-foreground",
  secondary: "bg-secondary/20",
  success: "bg-success/10",
  warning: "bg-warning/10",
};

const iconVariants = {
  default: "bg-muted text-muted-foreground",
  primary: "bg-primary-foreground/20 text-primary-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  success: "bg-success text-success-foreground",
  warning: "bg-warning text-warning-foreground",
};

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  variant = "default",
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-all duration-300 hover:shadow-card-hover",
        variants[variant],
        className
      )}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p
              className={cn(
                "text-sm font-medium",
                variant === "primary" ? "text-primary-foreground/80" : "text-muted-foreground"
              )}
            >
              {title}
            </p>
            <p
              className={cn(
                "text-3xl font-bold tracking-tight font-display",
                variant === "primary" ? "text-primary-foreground" : "text-foreground"
              )}
            >
              {typeof value === "number" ? <StatsCounter value={value} /> : value}
            </p>
            {description && (
              <p
                className={cn(
                  "text-xs",
                  variant === "primary" ? "text-primary-foreground/70" : "text-muted-foreground"
                )}
              >
                {description}
              </p>
            )}
            {trend ? (
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    "text-xs font-medium",
                    trend.isPositive ? "text-success" : "text-destructive"
                  )}
                >
                  {trend.isPositive ? "+" : "-"}
                  {Math.abs(trend.value)}%
                </span>
                <span
                  className={cn(
                    "text-xs",
                    variant === "primary" ? "text-primary-foreground/60" : "text-muted-foreground"
                  )}
                >
                  from last month
                </span>
              </div>
            ) : null}
          </div>
          <div
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-xl",
              iconVariants[variant]
            )}
          >
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
