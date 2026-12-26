import { BrandLogo } from "@/components/common/brand-logo";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

interface AuthCardShellProps {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthCardShell({ title, description, children, footer }: AuthCardShellProps) {
  return (
    <div className="relative flex min-h-[calc(100vh-8rem)] items-center justify-center px-4 py-12 bg-grid-subtle">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/50 via-background/85 to-background"
      />
      <div className="relative w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandLogo showTagline />
        </div>
        <Card className="shadow-elevated border-border/90">
          <CardHeader className="space-y-1.5 pb-4 text-center">
            <CardTitle className="font-display text-2xl font-bold tracking-tight">
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
          {footer ? (
            <CardFooter className="justify-center border-t border-border pt-4 text-xs text-muted-foreground">
              {footer}
            </CardFooter>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
