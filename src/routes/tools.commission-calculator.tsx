import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/commission-calculator")({
  head: () => businessToolHead("commission-calculator"),
  component: () => <BusinessCalculatorTool kind="commission" />,
});