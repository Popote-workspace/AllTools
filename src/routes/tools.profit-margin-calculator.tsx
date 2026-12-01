import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/profit-margin-calculator")({
  head: () => businessToolHead("profit-margin-calculator"),
  component: () => <BusinessCalculatorTool kind="profit-margin" />,
});