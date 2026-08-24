export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Serve the HTML chat interface on the root path
    if (url.pathname === '/' && request.method === 'GET') {
      const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Workers AI Chat</title>
          <style>
            body { font-family: sans-serif, system-ui; max-width: 600px; margin: 40px auto; padding: 0 20px; background: #f9f9f9; color: #333; }
            #chat-container { background: #fff; border-radius: 8px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
            #chat-box { height: 400px; overflow-y: auto; border: 1px solid #eaeaea; padding: 15px; margin-bottom: 15px; border-radius: 6px; background: #fafafa; display: flex; flex-direction: column; gap: 10px; }
            .message { padding: 10px 14px; border-radius: 6px; max-width: 80%; line-height: 1.4; }
            .user { background: #0070f3; color: white; align-self: flex-end; }
            .assistant { background: #eaeaea; color: #111; align-self: flex-start; }
            .input-group { display: flex; gap: 10px; }
            input[type="text"] { flex: 1; padding: 10px 14px; border: 1px solid #ccc; border-radius: 6px; font-size: 16px; }
            button { padding: 10px 20px; background: #0070f3; color: white; border: none; border-radius: 6px; font-size: 16px; cursor: pointer; }
            button:hover { background: #0051a2; }
          </style>
        </head>
        <body>
          <div id="chat-container">
            <h2>Cloudflare Workers AI Chat</h2>
            <div id="chat-box"></div>
            <div class="input-group">
              <input type="text" id="message-input" placeholder="Enter your message..." autofocus />
              <button onclick="sendMessage()">Send</button>
            </div>
          </div>

          <script>
            const chatBox = document.getElementById('chat-box');
            const messageInput = document.getElementById('message-input');
            let history = [];

            messageInput.addEventListener('keypress', function(e) {
              if (e.key === 'Enter') sendMessage();
            });

            async function sendMessage() {
              const text = messageInput.value.trim();
              if (!text) return;

              // Append user message to UI
              appendMessage(text, 'user');
              messageInput.value = '';

              try {
                const response = await fetch('/api/chat', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ message: text, history })
                });

                const data = await response.json();
                if (data.response) {
                  appendMessage(data.response, 'assistant');
                  // Update conversation history
                  history.push({ role: 'user', content: text });
                  history.push({ role: 'assistant', content: data.response });
                } else if (data.error) {
                  appendMessage('Error: ' + data.error, 'assistant');
                }
              } catch (err) {
                appendMessage('Error communicating with server.', 'assistant');
              }
            }

            function appendMessage(text, sender) {
              const div = document.createElement('div');
              div.className = \`message \${sender}\`;
              div.textContent = text;
              chatBox.appendChild(div);
              chatBox.scrollTop = chatBox.scrollHeight;
            }
          </script>
        </body>
        </html>
      `;

      return new Response(htmlContent, {
        headers: { 'Content-Type': 'text/html;charset=UTF-8' },
      });
    }

    // Handle model listing endpoint on /list-model
    if (url.pathname === '/list-model' && request.method === 'GET') {
      const models = {
        activeModel: "@cf/meta/llama-3.1-8b-instruct-fast",
        alternatives: [
          "@cf/meta/llama-3.1-8b-instruct-fast",
          "@cf/zai-org/glm-4.7-flash"
        ]
      };

      return new Response(JSON.stringify(models, null, 2), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Handle chat requests on the /api/chat endpoint
    if (url.pathname === '/api/chat' && request.method === 'POST') {
      try {
        const { message, history } = await request.json();

        if (!message) {
          return new Response(JSON.stringify({ error: 'Message is required' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        const messages = [
          { role: 'system', content: 'You are a helpful AI assistant.' },
          ...(history || []),
          { role: 'user', content: message }
        ];

        // Updated to use the active non-deprecated model variant
        const aiResponse = await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
          messages,
        });

        return new Response(JSON.stringify(aiResponse), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });

      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response('Not Found', { status: 404 });
  },
};
