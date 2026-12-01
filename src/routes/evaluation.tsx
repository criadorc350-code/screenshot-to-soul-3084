import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/evaluation")({
  head: () => ({
    meta: [
      { title: "LoopBench | Evaluation" },
      { name: "description", content: "Compare model versions on the same held-out task set." },
      { property: "og:title", content: "LoopBench | Evaluation" },
      { property: "og:description", content: "Compare model versions on the same held-out task set." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EvaluationPage,
});

function EvaluationPage() {
  return <LoopBenchSection page="evaluation" />;
}