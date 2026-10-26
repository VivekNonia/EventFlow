import { useId } from "react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";

export type BrandVariant = "navbar" | "icon" | "footer" | "wordmark";
export type BrandSize = "sm" | "md" | "lg";

type BrandMarkProps = {
  variant?: BrandVariant;
  size?: BrandSize;
  compact?: boolean;
  light?: boolean;
  className?: string;
};

const iconSizes: Record<BrandSize, string> = {
  sm: "size-7",
  md: "size-8",
  lg: "size-9",
};

export function BrandMark({ variant = "navbar", size = "md", compact = false, light = false, className }: BrandMarkProps) {
  const resolvedVariant = compact ? "icon" : variant;
  const showIcon = resolvedVariant !== "wordmark";
  const showWordmark = resolvedVariant !== "icon";

  return (
    <Link
      to="/"
      className={cn(
        "group inline-flex items-center gap-2.5 rounded-lg transition-opacity hover:opacity-95",
        light ? "text-white" : "text-slate-950 dark:text-white",
        className,
      )}
      aria-label="EVENTFLOW home"
    >
      {showIcon && <BrandIcon size={size} decorative />}
      {showWordmark && (
        <span className={cn("font-display font-extrabold tracking-[0.12em]", resolvedVariant === "footer" ? "text-base" : "text-[15px]")}>
          <span className={light ? "text-white" : "text-slate-950 dark:text-white"}>EVENT</span>
          <span className="bg-gradient-to-r from-violet-600 via-violet-500 to-violet-300 bg-clip-text text-transparent dark:from-violet-300 dark:via-violet-400 dark:to-violet-200">FLOW</span>
        </span>
      )}
    </Link>
  );
}

export function BrandIcon({ size = "md", decorative = false, className }: { size?: BrandSize; decorative?: boolean; className?: string }) {
  const id = useId().replaceAll(":", "");
  const backgroundId = `eventflow-background-${id}`;
  const ribbonId = `eventflow-ribbon-${id}`;
  const glowId = `eventflow-glow-${id}`;

  return (
    <svg
      viewBox="0 0 40 40"
      className={cn(iconSizes[size], "shrink-0", className)}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : "EVENTFLOW icon"}
      focusable="false"
    >
      <defs>
        <linearGradient id={backgroundId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#5B21B6" />
          <stop offset="0.52" stopColor="#4C1D95" />
          <stop offset="1" stopColor="#17104A" />
        </linearGradient>
        <linearGradient id={ribbonId} x1="8" y1="8" x2="30" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F5F3FF" />
          <stop offset="0.48" stopColor="#C4B5FD" />
          <stop offset="1" stopColor="#7C3AED" />
        </linearGradient>
        <radialGradient id={glowId} cx="0" cy="0" r="1" gradientTransform="translate(19 17) rotate(90) scale(17)">
          <stop stopColor="#A78BFA" stopOpacity="0.38" />
          <stop offset="1" stopColor="#7C3AED" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="1.5" y="1.5" width="37" height="37" rx="11" fill={`url(#${backgroundId})`} stroke="#8B5CF6" strokeOpacity="0.8" strokeWidth="1.25" />
      <circle cx="19" cy="17" r="16" fill={`url(#${glowId})`} />
      <path d="M8.8 13.8C10.5 10.3 13.6 8.4 18 8.4h11.1c-.25 3.2-1.6 5.45-4.15 6.48-1.45.58-3.25.7-5.72.7h-3.54c-2.75 0-4.6.3-6.85 1.2.08-1.2.07-1.92-.04-2.98Z" fill="#7C3AED" />
      <path d="M8.9 20.45c1.5-1.7 3.55-2.55 6.08-2.55h8.2c-1.35 1.9-3.2 3.15-5.65 3.62-1.4.27-3.13.32-5.05.32H8.9v-1.39Z" fill="#A78BFA" />
      <path d="M8.55 27.35c1.4-3.18 4.1-4.82 8.18-4.82h11.32c-.35 3.4-1.72 5.5-4.4 6.35-1.45.47-3.5.5-5.63.5h-4.1c-2.55 0-4.2-.67-5.37-2.03Z" fill="#7C3AED" />
      <path d="M9.05 30.6c1.02-2.28 2.3-4.1 3.9-5.88 1.45-1.62 3.35-2.9 5.45-3.83 2.27-1.02 3.87-2.28 5.08-4.08 1.52-2.27 1.75-4.48 1.8-7.83.83 3.5.9 6.62-.17 9.25-1.02 2.48-3.1 4.42-5.95 5.87-2.17 1.1-3.85 2.45-5.17 4.4-.43.64-.8 1.32-1.1 2.1Z" fill={`url(#${ribbonId})`} />
    </svg>
  );
}
