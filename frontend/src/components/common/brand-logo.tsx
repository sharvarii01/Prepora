import Link from "next/link";
import { BRAND } from "@/constants/app";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  showTagline?: boolean;
  href?: string;
  className?: string;
}

export function BrandLogo({ showTagline = false, href = "/", className }: BrandLogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span
        aria-hidden="true"
        className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold tracking-tight text-primary-foreground shadow-sm"
      >
        P
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-bold tracking-[0.06em] text-foreground">
          {BRAND.name}
        </span>
        {showTagline ? (
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">
            {BRAND.tagline}
          </span>
        ) : null}
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md">
      {content}
    </Link>
  );
}
