# AI Agent Laptop Controller

Control your laptop using natural language through a chat interface.

## Project Structure

```
openclaw-app/
├── client/          # React frontend
│   ├── public/
│   ├── src/
│   └── package.json
├── server/          # Express backend with AI agent
│   ├── src/
│   │   ├── agent.js    # AI agent logic
│   │   └── index.js    # Express server
│   └── package.json
└── README.md
```

## Setup Instructions

### 1. Install Server Dependencies

```powershell
cd server
npm install
```

### 2. Install Client Dependencies

```powershell
cd client
npm install
```

### 3. Start the Server

```powershell
cd server
npm start
```

Server will run on `http://localhost:3001`

### 4. Start the Client (in a new terminal)

```powershell
cd client
npm start
```

Client will run on `http://localhost:3000`

## Usage

1. Open your browser to `http://localhost:3000`
2. Type commands in natural language
3. The AI agent will interpret and execute them

### Example Commands

- "List all files in current directory"
- "Create a folder called demo"
- "Show me the current directory path"
- "Check Node.js version"
- "Create a file called test.txt with content Hello World"
- "Delete the demo folder"

## Features

- 🤖 Natural language processing with OpenAI
- 💬 Chat interface for continuous conversation
- ✅ Command execution feedback
- 🎨 Modern, responsive UI
- 🔄 Real-time updates

## API Endpoint

**POST** `http://localhost:3001/agent`

Request body:
```json
{
  "query": "Your command here"
}
```

Response:
```json
{
  "success": true,
  "result": {
    "reasoning": "Step-by-step reasoning",
    "response_to_user": "Response message",
    "tool_call": {
      "tool_name": "executeCommand",
      "params": ["command"]
    },
    "execution_output": "Command output",
    "execution_success": true
  }
}
```

## Tech Stack

- **Frontend**: React 18
- **Backend**: Node.js + Express
- **AI**: OpenAI API with Zod schema validation
- **Styling**: Custom CSS

## Notes

- The agent runs commands on your machine, so use with caution
- Make sure you have proper API key configured in `server/src/agent.js`
- Commands execute in the server's working directory
