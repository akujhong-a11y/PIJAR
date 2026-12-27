import { Badge } from "@/components/feedback";
import type { EventInfo } from "./catalog-http";

export const eventLabels: Record<EventInfo["status"], string> = {
  draft: "Draf",
  published: "Terbit",
  archived: "Arsip",
};

export function EventStatus({ status }: { status: EventInfo["status"] }) {
  return (
    <Badge
      tone={
        status === "published"
          ? "success"
          : status === "draft"
            ? "warning"
            : "neutral"
      }
    >
      {eventLabels[status]}
    </Badge>
  );
}
