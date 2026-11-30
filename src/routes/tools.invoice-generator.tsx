import { createFileRoute } from "@tanstack/react-router";
import { BusinessDocumentTool } from "@/components/business/BusinessDocumentTool";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/invoice-generator")({
  head: () => businessToolHead("invoice-generator"),
  component: () => <BusinessDocumentTool kind="invoice" />,
});