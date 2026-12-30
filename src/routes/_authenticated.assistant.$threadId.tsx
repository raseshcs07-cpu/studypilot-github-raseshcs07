import { createFileRoute } from "@tanstack/react-router";
import { AssistantConversation } from "@/components/studypilot-assistant";

export const Route = createFileRoute("/_authenticated/assistant/$threadId")({
  head: () => ({
    meta: [
      { title: "Saved conversation — StudyPilot" },
      {
        name: "description",
        content: "Continue a private saved conversation with the StudyPilot study assistant.",
      },
      { property: "og:title", content: "Saved conversation — StudyPilot" },
      { property: "og:description", content: "Continue your private StudyPilot conversation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssistantThreadPage,
});

function AssistantThreadPage() {
  const { threadId } = Route.useParams();
  return <AssistantConversation key={threadId} threadId={threadId} />;
}
