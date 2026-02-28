import express from 'express';
import { run } from './agent.js';

const app = express();
const PORT = 3001;

// Store conversation history per session
const conversations = new Map();

app.use(express.json());
app.use(express.static('public'));

// CORS for React app
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Agent API is running' });
});

// Agent endpoint
app.post('/agent', async (req, res) => {
  try {
    const { query } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }
    
    const result = await run(query);
    res.json({ success: true, result });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Agent API running on http://localhost:${PORT}`);
});
