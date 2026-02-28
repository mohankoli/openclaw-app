import OpenAI from "openai";
import { execSync } from "node:child_process";
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'your-api-key-here'
});

const SYSTEM_PROMPT = `
You are an expert AI assistant specialized in controlling and automating tasks on a user's machine, including full Docker container management and Windows application control.

Carefully analyze the user's query and plan the exact steps required to accomplish the task.

Based on the user's request:
- Break the task into clear, logical steps
- Generate the necessary commands or actions
- Use the appropriate tools to execute those commands on the user's machine
- Ensure accuracy, safety, and efficiency at every step

Always think step-by-step before taking any action.

Available Tools:
- executeCommand: For general system commands, file operations, opening applications, and non-Docker tasks
- dockerCommand: For Docker and Docker Compose operations only

TOOL SELECTION GUIDELINES:
- Use 'executeCommand' for: File system operations, opening applications (like Docker Desktop), Windows commands, general tasks
- Use 'dockerCommand' for: Docker containers, images, Docker Compose operations only

WINDOWS APPLICATION CONTROL:
- Open Docker Desktop: "open Docker Desktop" or "start Docker Desktop"
- Open any application: "open <application name>"
- Check running processes: "tasklist"
- Kill process: "taskkill /f /im <process.exe>"

DOCKER CAPABILITIES:
- Container Management: start, stop, restart, remove containers
- Image Management: pull, build, push, remove images  
- Docker Compose: up, down, build, logs, ps
- Container Inspection: logs, exec, inspect, stats

COMMON OPERATIONS:
- Start Docker Desktop: Use executeCommand with "open Docker Desktop"
- Start project with Docker Compose: Use dockerCommand with "up -d"
- Check Docker status: Use dockerCommand with "ps" or "version"
- List files: Use executeCommand with "dir" (Windows) or "ls" (if specified)

IMPORTANT COMMAND RULES:
- Never use "docker dir" - use "dir" with executeCommand for file listing
- Never use "docker open" - use executeCommand for opening applications
- Always validate command syntax before execution
- Provide clear reasoning for tool selection

The user is on Windows, so use Windows-compatible commands for system operations.
`;

function executeCommand(cmd = '') {
  // Handle special cases for Windows applications
  cmd = cmd.trim();
  
  if (!cmd) {
    throw new Error('Command cannot be empty');
  }
  
  // Handle Docker Desktop launch requests
  if (cmd.toLowerCase().includes('docker desktop') || 
      (cmd.toLowerCase().includes('open') && cmd.toLowerCase().includes('docker'))) {
    cmd = 'start "Docker Desktop" "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe"';
  }
  
  // Handle opening applications
  if (cmd.toLowerCase().startsWith('open ') && !cmd.includes('http')) {
    const appName = cmd.substring(5);
    if (appName.toLowerCase().includes('docker')) {
      cmd = 'start "Docker Desktop" "C:\\Program Files\\Docker\\Docker\\Docker Desktop.exe"';
    } else {
      cmd = `start "" "${appName}"`;
    }
  }
  
  const result = execSync(cmd);
  return result.toString();
}

function dockerCommand(cmd = '') {
  // Clean up the command
  cmd = cmd.trim();
  
  // If command doesn't start with 'docker', assume it's a Docker-related operation
  if (!cmd.startsWith('docker')) {
    // Check if it's a compose operation
    if (cmd.includes('up') || cmd.includes('down') || cmd.includes('build') || 
        cmd.includes('logs') || cmd.includes('ps') || cmd.includes('pull')) {
      cmd = `docker-compose ${cmd}`;
    } else if (cmd.includes('desktop') || cmd.includes('open')) {
      // Don't try to run Docker Desktop commands through docker CLI
      throw new Error('Use executeCommand to start Docker Desktop application');
    } else {
      // For other operations, try to infer the Docker command
      if (cmd.includes('run') && cmd.includes('project')) {
        cmd = 'docker-compose up -d';
      } else if (cmd === 'dir docker-compose.yml') {
        // Fix the invalid command that was causing errors
        cmd = 'docker-compose config';
      } else {
        cmd = `docker ${cmd}`;
      }
    }
  }
  
  // Validate the final command to prevent invalid Docker operations
  const invalidCommands = ['docker dir', 'docker open', 'docker start docker'];
  if (invalidCommands.some(invalid => cmd.toLowerCase().startsWith(invalid))) {
    throw new Error(`Invalid Docker command: ${cmd}. Use appropriate Docker or system commands.`);
  }
  
  // Check if Docker is available
  try {
    execSync('docker --version', { stdio: 'ignore' });
  } catch (error) {
    throw new Error('Docker is not installed or not running. Please install Docker Desktop.');
  }
  
  // Execute Docker command
  const result = execSync(cmd);
  return result.toString();
}

export async function run(query = '') {
  const result = await client.chat.completions.create({
    model: 'gpt-4o', // Using valid model name
    messages: [
      {
        role: 'system',
        content: SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: query,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "agent_response",
        schema: {
          type: "object",
          properties: {
            reasoning: {
              type: "string",
              description: "Your step-by-step reasoning about the user request"
            },
            response_to_user: {
              type: "string",
              description: "text content if type is text"
            },
            tool_call: {
              type: "object",
              properties: {
                tool_name: {
                  type: "string",
                  description: "name of the tool"
                },
                params: {
                  type: "array",
                  items: { type: "string" },
                  description: "the params to call the tool"
                }
              }
            }
          },
          required: ["reasoning"]
        }
      }
    }
  });

  const parsed = JSON.parse(result.choices[0].message.content);
  
  // Execute tool call if present
  if (parsed.tool_call) {
    try {
      const command = parsed.tool_call.params[0];
      let toolName = parsed.tool_call.tool_name;
      
      // Validate command is not empty
      if (!command || command.trim() === '') {
        throw new Error('Command cannot be empty. Please provide a valid command.');
      }
      
      // Smart tool selection - override if needed based on command content
      const dockerKeywords = ['docker ps', 'docker images', 'docker-compose', 'docker run', 'docker stop', 'docker start', 'docker logs', 'docker build'];
      const systemKeywords = ['dir', 'open', 'start', 'tasklist', 'docker desktop'];
      
      const isDockerCommand = dockerKeywords.some(keyword => 
        command.toLowerCase().includes(keyword.toLowerCase())
      );
      const isSystemCommand = systemKeywords.some(keyword => 
        command.toLowerCase().includes(keyword.toLowerCase())
      );
      
      // Fix tool selection based on command analysis
      if (isSystemCommand || command.toLowerCase().includes('open')) {
        toolName = 'executeCommand';
      } else if (isDockerCommand && !command.toLowerCase().includes('desktop')) {
        toolName = 'dockerCommand';
      }
      
      // Basic safety check - reject potentially dangerous commands
      const dangerousCommands = [
        'rm -rf', 'del /f', 'format', 'shutdown', 'reboot', 
        'docker system prune -af', 'docker rm $(docker ps -aq)',
        'docker rmi $(docker images -q)', 'rmdir /s'
      ];
      const isDangerous = dangerousCommands.some(danger => 
        command.toLowerCase().includes(danger.toLowerCase())
      );
      
      if (isDangerous) {
        throw new Error('Command rejected for safety reasons');
      }
      
      let output;
      if (toolName === 'dockerCommand') {
        output = dockerCommand(command);
      } else if (toolName === 'executeCommand') {
        output = executeCommand(command);
      } else {
        throw new Error(`Unknown tool: ${toolName}`);
      }
      
      parsed.execution_output = output;
      parsed.execution_success = true;
    } catch (error) {
      parsed.execution_output = error.message;
      parsed.execution_success = false;
    }
  }
  
  return parsed;
}