import { createFileRoute } from "@tanstack/react-router";
import { BusinessProductivityTool } from "@/components/business/BusinessProductivity";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/business-expense-tracker")({
  head: () => businessToolHead("business-expense-tracker"),
  component: () => <BusinessProductivityTool kind="expense-tracker" />,
});