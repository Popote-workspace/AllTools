import { createFileRoute } from "@tanstack/react-router";
import { BusinessProductivityTool } from "@/components/business/BusinessProductivity";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/business-name-generator")({
  head: () => businessToolHead("business-name-generator"),
  component: () => <BusinessProductivityTool kind="business-names" />,
});