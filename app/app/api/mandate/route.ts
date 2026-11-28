import { NextResponse } from "next/server";

import { AgentAsleepError, proposeMandate } from "@/lib/agent";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  let body: { thesis?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const thesis = (body.thesis ?? "").trim();
  if (thesis.length < 12) {
    return NextResponse.json(
      { error: "thesis_too_short", message: "Describe the view in at least a sentence." },
      { status: 400 }
    );
  }

  try {
    const proposal = await proposeMandate(thesis);
    return NextResponse.json({ proposal });
  } catch (error) {
    if (error instanceof AgentAsleepError) {
      // The demo depends on this being a hard 503: the agent is dead, and
      // nothing downstream is allowed to compensate for it.
      return NextResponse.json({ error: "agent_offline", message: error.message }, { status: 503 });
    }
    return NextResponse.json(
      { error: "proposal_failed", message: error instanceof Error ? error.message : "unknown error" },
      { status: 500 }
    );
  }
}
