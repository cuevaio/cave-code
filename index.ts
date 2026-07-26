import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { config } from "dotenv";
import { calculateSessionPrice } from "./pricing";

const environmentDirectory = import.meta.dir;
const workingDirectory = process.cwd();

const { error } = config({
  path: `${environmentDirectory}/.env`,
  override: true,
  quiet: true,
});

if (error) {
  throw error;
}

const { mastra } = await import("./src/mastra");

const { values } = parseArgs({
  options: {
    prompt: {
      type: "string",
    },
  },
});

if (!values.prompt) {
  throw new Error('Usage: bun run index.ts --prompt "Your prompt"');
}

const agent = mastra.getAgentById("coding-agent");

console.log(workingDirectory);

const stream = await agent.stream(`${values.prompt}\n\nYou are at ${workingDirectory}`);

for await (const chunk of stream.fullStream) {
  if (chunk.type === "tool-call-approval") {
    const terminal = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    let answer = "";

    try {
      answer = await terminal.question(
        `\nApproval required for ${chunk.payload.toolName}:\n${JSON.stringify(chunk.payload.args, null, 2)}\nApprove? [y/N] `,
      );
    } finally {
      terminal.close();
    }

    const approved = ["y", "yes"].includes(answer.trim().toLowerCase());
    const resumedStream = approved
      ? await agent.approveToolCall({
          runId: stream.runId,
          toolCallId: chunk.payload.toolCallId,
        })
      : await agent.declineToolCall({
          runId: stream.runId,
          toolCallId: chunk.payload.toolCallId,
        });

    process.stdout.write(approved ? "Approved.\n" : "Declined.\n");
    for await (const text of resumedStream.textStream) {
      process.stdout.write(text);
    }
  }
  if (chunk.type === "text-delta") {
    process.stdout.write(chunk.payload.text);
  }
}

const [usage, steps] = await Promise.all([stream.usage, stream.steps]);
const numberFormat = new Intl.NumberFormat("en-US");
const usageDetails = [
  `${numberFormat.format(usage.inputTokens ?? 0)} input`,
  usage.cachedInputTokens ? `${numberFormat.format(usage.cachedInputTokens)} cached` : undefined,
  usage.cacheCreationInputTokens
    ? `${numberFormat.format(usage.cacheCreationInputTokens)} cache writes`
    : undefined,
  `${numberFormat.format(usage.outputTokens ?? 0)} output`,
  usage.reasoningTokens ? `${numberFormat.format(usage.reasoningTokens)} reasoning` : undefined,
].filter(Boolean);
const sessionPrice = calculateSessionPrice(steps.map((step) => step.usage));

process.stdout.write(
  `\n\nTokens: ${numberFormat.format(usage.totalTokens ?? 0)} (${usageDetails.join(", ")})\nPrice: $${sessionPrice.toFixed(6)}\n`,
);
