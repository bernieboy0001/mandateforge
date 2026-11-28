import { NextResponse } from "next/server";

import { agentStatus, sleepAgent, wakeAgent } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(agentStatus());
}

export async function POST(request: Request) {
  let action: string | undefined;
  try {
    ({ action } = await request.json());
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (action === "sleep") return NextResponse.json(sleepAgent());
  if (action === "wake") return NextResponse.json(wakeAgent());
  return NextResponse.json({ error: "unknown_action" }, { status: 400 });
}
