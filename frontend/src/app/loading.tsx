import { LoadingState, PageContainer } from "@/components/shared";

export default function GlobalLoading() {
  return (
    <PageContainer className="py-12 space-y-6">
      <LoadingState variant="lines" count={2} className="max-w-md" />
      <LoadingState variant="cards" count={4} />
      <LoadingState variant="panel" />
    </PageContainer>
  );
}
