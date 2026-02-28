import React, { useState, useEffect, useRef } from 'react';
import './App.css';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = {
      type: 'user',
      content: input,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:3001/agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: input }),
      });

      const data = await response.json();

      if (data.success) {
        const agentMessage = {
          type: 'agent',
          content: data.result.response_to_user || data.result.reasoning,
          execution: data.result.execution_output,
          executionSuccess: data.result.execution_success,
          toolCall: data.result.tool_call,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, agentMessage]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            type: 'agent',
            content: 'Error: ' + data.error,
            timestamp: new Date(),
          },
        ]);
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          type: 'agent',
          content: 'Connection error: ' + error.message,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <div className="chat-container">
        <div className="chat-header">
          <h1>Mohan openclow Agent Assistant</h1>
          <p>Control my laptop with natural language</p>
        </div>

        <div className="chat-messages">
          {messages.length === 0 && (
            <div className="welcome-message">
              <h2>Welcome! </h2>
              <p>Ask me to control your laptop!</p>
              {/* <div className="examples">
                <p><strong>Try these commands:</strong></p>
                <ul>
                  <li>"List all files in current directory"</li>
                  <li>"Create a folder called demo"</li>
                  <li>"Show me the current directory"</li>
                  <li>"Check Node.js version"</li>
                </ul>
              </div> */}
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={idx} className={`message ${msg.type}`}>
              <div className="message-wrapper">
                <div className="message-label">
                  {msg.type === 'user' ? 'You' : '🤖 Agent'}
                </div>
                <div className="message-content">
                  {msg.content}

                  {msg.execution && (
                    <div
                      className={`execution-output ${
                        msg.executionSuccess ? 'success' : 'error'
                      }`}
                    >
                      <strong>
                        {msg.executionSuccess ? '✓ Executed:' : '✗ Error:'}
                      </strong>
                      <pre>{msg.execution}</pre>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="message agent">
              <div className="message-wrapper">
                <div className="message-label">🤖 Agent</div>
                <div className="message-content">
                  <div className="loading">
                    <div className="loading-dot"></div>
                    <div className="loading-dot"></div>
                    <div className="loading-dot"></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-container">
          <form className="chat-input-form" onSubmit={sendMessage}>
            <input
              type="text"
              className="chat-input"
              placeholder="Type your command here... (e.g., 'List all files')"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
            />
            <button
              type="submit"
              className="send-button"
              disabled={loading || !input.trim()}
            >
              {loading ? '...' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default App;
