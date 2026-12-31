import { PageContainer } from "@/components/shared/page-container";
import { Separator } from "@/components/ui/separator";
import { BRAND } from "@/constants/app";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-card/50">
      <PageContainer size="wide" className="py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="font-display text-sm font-bold tracking-[0.06em] text-foreground">
              {BRAND.name}
            </p>
            <p className="text-xs text-muted-foreground">{BRAND.tagline}</p>
          </div>
          <p className="text-xs text-muted-foreground">
            AI-Powered Interview &amp; Placement Preparation Platform
          </p>
        </div>
        <Separator className="my-5" />
        <p className="text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} {BRAND.name}. All rights reserved.
        </p>
      </PageContainer>
    </footer>
  );
}
