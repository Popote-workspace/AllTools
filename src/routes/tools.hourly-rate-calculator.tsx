import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/hourly-rate-calculator")({
  head: () => businessToolHead("hourly-rate-calculator"),
  component: () => <BusinessCalculatorTool kind="hourly-rate" />,
});