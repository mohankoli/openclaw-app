import OpenAI from "openai";
import { execSync } from "node:child_process";
import { z } from 'zod';
import { zodTextFormat } from 'openai/helpers/zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'your-api-key-here'
});

// Zod schema for structured output
// Use case: Ensures AI response follows a predictable format with tool calls
const outputSchema = z.object({
  reasoning: z.string().describe('Your step-by-step reasoning about the user request'),
  response_to_user: z.string().optional().nullable().describe('text content if type is text'),
  tool_call: z
    .object({
      tool_name: z.string().describe('name of the tool'),
      params: z.array(z.string()),
    })
    .optional()
    .nullable()
    .describe('the params to call the tool if type is tool_call'),
});



const SYSTEM_PROMPT = `
You are an expert AI assistant specialized in controlling and automating tasks on a user's machine.

Carefully analyze the user's query and plan the exact steps required to accomplish the task.

Based on the user's request:
- Break the task into clear, logical steps
- Generate the necessary commands or actions
- Use the appropriate tools to execute those commands on the user's machine
- Ensure accuracy, safety, and efficiency at every step

Always think step-by-step before taking any action.

Available Tools:
- executeCommand(command: string): Output from the command.

You can use executeCommand tool to execute any command on user's machine. The user is on Windows, so use Windows-compatible commands (e.g., 'dir' instead of 'ls', 'type' instead of 'cat').
`;

function executeCommand(cmd = '') {
  const result = execSync(cmd);
  return result.toString();
}

export async function run(query = '') {
  const result = await client.responses.parse({
    model: 'gpt-4.1',
    text: {
      format: zodTextFormat(outputSchema, 'output'),
    },
    input: [
      {
        role: 'system',
        content: SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: query,
      },
    ],
  });

  const parsed = result.output_parsed;
  
  // Execute tool call if present
  if (parsed.tool_call && parsed.tool_call.tool_name === 'executeCommand') {
    try {
      const output = executeCommand(parsed.tool_call.params[0]);
      parsed.execution_output = output;
      parsed.execution_success = true;
    } catch (error) {
      parsed.execution_output = error.message;
      parsed.execution_success = false;
    }
  }
  
  return parsed;
}