import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/break-even-calculator")({
  head: () => businessToolHead("break-even-calculator"),
  component: () => <BusinessCalculatorTool kind="break-even" />,
});