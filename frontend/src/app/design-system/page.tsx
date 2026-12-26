import type { Metadata } from "next";
import { DesignSystemShowcase } from "@/components/common/design-system-showcase";

export const metadata: Metadata = {
  title: "Design System",
  description: "PREPORA design tokens, shadcn/ui components, and reusable primitives.",
};

export default function DesignSystemPage() {
  return <DesignSystemShowcase />;
}
