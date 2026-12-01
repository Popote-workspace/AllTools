import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/markup-calculator")({
  head: () => businessToolHead("markup-calculator"),
  component: () => <BusinessCalculatorTool kind="markup" />,
});