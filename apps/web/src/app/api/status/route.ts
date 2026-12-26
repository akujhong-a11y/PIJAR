import { checkApiHealth } from "@/services/api-client";

export async function GET() {
  const available = await checkApiHealth();
  return Response.json(
    { status: available ? "connected" : "unavailable" },
    { status: available ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
