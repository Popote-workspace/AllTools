import { createFileRoute } from "@tanstack/react-router";
import { BusinessDocumentTool } from "@/components/business/BusinessDocumentTool";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/quotation-generator")({
  head: () => businessToolHead("quotation-generator"),
  component: () => <BusinessDocumentTool kind="quotation" />,
});