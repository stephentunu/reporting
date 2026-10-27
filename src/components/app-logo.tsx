import logoUrl from "@/assets/kijanaheri-logo.png";
import { cn } from "@/lib/utils";

interface AppLogoProps {
  size?: number;
  withWordmark?: boolean;
  wordmarkClassName?: string;
  className?: string;
}

export function AppLogo({ size = 40, withWordmark = true, wordmarkClassName, className }: AppLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <img
        src={logoUrl}
        alt="Kijanaheri Medical Center logo"
        width={size}
        height={size}
        className="shrink-0 rounded-md"
      />
      {withWordmark && (
        <div className="min-w-0">
          <p className={cn("truncate text-sm font-bold tracking-wide", wordmarkClassName)}>KIJANAHERI REPORTS</p>
          <p className="truncate text-[11px] font-medium opacity-70">Kijanaheri Medical Center</p>
        </div>
      )}
    </div>
  );
}
