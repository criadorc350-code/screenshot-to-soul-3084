import { createFileRoute } from "@tanstack/react-router";
import { LoopBenchSection } from "@/components/loopbench/loopbench-section";

export const Route = createFileRoute("/agents")({
  head: () => ({
    meta: [
      { title: "LoopBench | Agents" },
      { name: "description", content: "Manage agent definitions, model versions, endpoints, and available tools." },
      { property: "og:title", content: "LoopBench | Agents" },
      { property: "og:description", content: "Manage agent definitions, model versions, endpoints, and available tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AgentsPage,
});

function AgentsPage() {
  return <LoopBenchSection page="agents" />;
}