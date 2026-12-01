import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/failure-analysis")({
  head: () => ({
    meta: [
      { title: "LoopBench | Failure Analysis" },
      { name: "description", content: "Review suggested agent failure patterns against their original execution traces." },
      { property: "og:title", content: "LoopBench | Failure Analysis" },
      { property: "og:description", content: "Review suggested agent failure patterns against their original execution traces." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FailureAnalysisPage,
});

function FailureAnalysisPage() {
  return <LoopBenchSection page="failure-analysis" />;
}