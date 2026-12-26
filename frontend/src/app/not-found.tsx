import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { EmptyState, PageContainer } from "@/components/shared";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <PageContainer size="narrow" className="py-24">
      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="Page not found"
        description="The requested route does not exist in this PREPORA foundation workspace."
        action={
          <Button asChild variant="default">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" />
              Return to Foundation Overview
            </Link>
          </Button>
        }
      />
    </PageContainer>
  );
}
