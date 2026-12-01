import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/meeting-cost-calculator")({
  head: () => businessToolHead("meeting-cost-calculator"),
  component: () => <BusinessCalculatorTool kind="meeting-cost" />,
});