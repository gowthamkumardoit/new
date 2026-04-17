import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
        outline: "text-foreground",
        profit: "border-transparent bg-emerald-500/15 text-emerald-400 border-emerald-500/20",
        loss: "border-transparent bg-red-500/15 text-red-400 border-red-500/20",
        warning: "border-transparent bg-amber-500/15 text-amber-400 border-amber-500/20",
        info: "border-transparent bg-blue-500/15 text-blue-400 border-blue-500/20",
        nifty: "border-transparent bg-indigo-500/15 text-indigo-400 border-indigo-500/20",
        banknifty: "border-transparent bg-violet-500/15 text-violet-400 border-violet-500/20",
        sensex: "border-transparent bg-pink-500/15 text-pink-400 border-pink-500/20",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
