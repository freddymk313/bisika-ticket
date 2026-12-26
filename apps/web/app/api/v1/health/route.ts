import { jsonOk } from "@/lib/server/api-response";

export async function GET() {
  return jsonOk({
    status: "ok",
    service: "bisika-ticket-api",
  });
}
