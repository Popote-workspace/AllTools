import { createFileRoute } from "@tanstack/react-router";
import { BusinessDocumentTool } from "@/components/business/BusinessDocumentTool";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/receipt-generator")({
  head: () => businessToolHead("receipt-generator"),
  component: () => <BusinessDocumentTool kind="receipt" />,
});