import { createFileRoute } from "@tanstack/react-router";
import { BusinessDocumentTool } from "@/components/business/BusinessDocumentTool";
import { businessToolHead } from "@/lib/business-page-head";

export const Route = createFileRoute("/tools/delivery-note-generator")({
  head: () => businessToolHead("delivery-note-generator"),
  component: () => <BusinessDocumentTool kind="delivery" />,
});