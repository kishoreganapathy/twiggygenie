import { NextRequest, NextResponse } from "next/server";


export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversation_id, token } = body;

    if (
      typeof token !== "string" ||
      !token.trim() ||
      typeof message !== "string" ||
      !message.trim() ||
      typeof conversation_id !== "string" ||
      !conversation_id.trim()
    ) {
      return NextResponse.json(
        { error: "Token, message, and conversation ID are required." },
        { status: 400 }
      );
    }

    const agentUrl = process.env.AGENT_SERVICE_URL;

    if (!agentUrl) {
      return NextResponse.json(
        { error: "Agent service URL is not configured." },
        { status: 500 }
      );
    }

    const response = await fetch(`${agentUrl.replace(/\/$/, "")}/chat`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: message.trim(),
        conversation_id: conversation_id.trim(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(120000),
    });

    const result = await response.json();

    return NextResponse.json(result, { status: response.status });
  } catch (error) {
    console.error("Chat API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error && error.name === "TimeoutError"
            ? "The agent took too long to respond. Please try again."
            : "Could not connect to Twiggy Genie. Check that the agent service is running.",
      },
      { status: 502 }
    );
  }
}
