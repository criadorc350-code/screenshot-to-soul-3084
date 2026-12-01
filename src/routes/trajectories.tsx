import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/trajectories")({
  head: () => ({
    meta: [
      { title: "LoopBench | Trajectories" },
      { name: "description", content: "Inspect agent tasks from initial prompt through tool calls, errors, and final outcome." },
      { property: "og:title", content: "LoopBench | Trajectories" },
      { property: "og:description", content: "Inspect agent tasks from initial prompt through tool calls, errors, and final outcome." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TrajectoriesPage,
});

function TrajectoriesPage() {
  return <LoopBenchSection page="trajectories" />;
}