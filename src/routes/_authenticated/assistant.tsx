import { createFileRoute } from "@tanstack/react-router";
import { AssistantHome } from "@/components/studypilot-assistant";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: "StudyPilot Assistant — StudyPilot" },
      {
        name: "description",
        content:
          "Start or revisit a private StudyPilot conversation for study help or everyday chat.",
      },
      { property: "og:title", content: "StudyPilot Assistant — StudyPilot" },
      {
        property: "og:description",
        content: "Private, saved conversations for study help and everyday chat.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssistantHome,
});
