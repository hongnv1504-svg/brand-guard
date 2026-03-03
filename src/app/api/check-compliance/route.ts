import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function POST(req: NextRequest) {
  try {
    const { content, guidelines } = await req.json();

    if (!content || !guidelines) {
      return NextResponse.json(
        { error: "Missing content or guidelines" },
        { status: 400 }
      );
    }

    const stream = client.messages.stream({
      model: "claude-opus-4-6",
      max_tokens: 4096,
      thinking: { type: "enabled", budget_tokens: 2000 },
      system: `You are a brand compliance expert. Analyze the provided content against the brand guidelines and return a detailed compliance report.

Your report must include:
1. Overall compliance score (0-100)
2. List of compliance issues found (if any)
3. List of compliant elements
4. Specific recommendations for improvement

Be precise, actionable, and constructive in your feedback.`,
      messages: [
        {
          role: "user",
          content: `Please analyze the following content for brand guideline compliance.

## Brand Guidelines:
${guidelines}

## Content to Check:
${content}

Provide a structured compliance report.`,
        },
      ],
    });

    // Stream the response as plain text
    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (error) {
    console.error("Compliance check error:", error);
    return NextResponse.json(
      { error: "Failed to check compliance" },
      { status: 500 }
    );
  }
}
