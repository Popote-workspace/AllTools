import { createFileRoute } from "@tanstack/react-router";
import { BusinessProductivityTool } from "@/components/business/BusinessProductivity";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/staff-shift-scheduler")({
  head: () => businessToolHead("staff-shift-scheduler"),
  component: () => <BusinessProductivityTool kind="shift-scheduler" />,
});