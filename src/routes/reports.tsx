import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/reports")({
  head: () => ({
    meta: [
      { title: "LoopBench | Reports" },
      { name: "description", content: "Export benchmark runs, dataset versions, methodology, outcomes, and limitations." },
      { property: "og:title", content: "LoopBench | Reports" },
      { property: "og:description", content: "Export benchmark runs, dataset versions, methodology, outcomes, and limitations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  return <LoopBenchSection page="reports" />;
}