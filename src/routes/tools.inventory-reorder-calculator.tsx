import { createFileRoute } from "@tanstack/react-router";
import { BusinessCalculatorTool } from "@/components/business/BusinessCalculators";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/inventory-reorder-calculator")({
  head: () => businessToolHead("inventory-reorder-calculator"),
  component: () => <BusinessCalculatorTool kind="inventory-reorder" />,
});