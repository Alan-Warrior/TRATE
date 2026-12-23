import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 3001);
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-helium';
const MAX_BODY_BYTES = 350_000;
const MAX_MESSAGES = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;

let rateLimitWindowStart = Date.now();
let requestCount = 0;

function sendJson(response, status, body, headers = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
  response.end(JSON.stringify(body));
}

function isRateLimited() {
  const now = Date.now();
  if (now - rateLimitWindowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitWindowStart = now;
    requestCount = 0;
  }

  requestCount += 1;
  return requestCount > MAX_REQUESTS_PER_WINDOW;
}

async function readJson(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must be valid JSON.');
    error.statusCode = 400;
    throw error;
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES) {
    return 'Send between 1 and 20 messages.';
  }

  for (const message of messages) {
    if (
      !message ||
      !['user', 'assistant'].includes(message.role) ||
      typeof message.content !== 'string' ||
      !message.content.trim() ||
      message.content.length > 4_000
    ) {
      return 'Each message needs a valid role and non-empty content under 4,000 characters.';
    }
  }

  if (messages.at(-1).role !== 'user') {
    return 'The latest message must be from the user.';
  }

  return null;
}

async function handleChat(request, response) {
  if (!process.env.GEMINI_API_KEY) {
    sendJson(response, 503, { error: 'Set GEMINI_API_KEY in server/.env to enable AI replies.' });
    return;
  }

  let body;
  try {
    body = await readJson(request);
  } catch (error) {
    sendJson(response, error.statusCode ?? 400, { error: error.message });
    return;
  }

  const validationError = validateMessages(body?.messages);
  if (validationError) {
    sendJson(response, 400, { error: validationError });
    return;
  }

  try {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: "You are TRATE's helpful AI assistant. Be clear, friendly, and concise." }],
          },
          contents: body.messages.map((message) => ({
            role: message.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: message.content }],
          })),
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    if (!upstream.ok) {
      sendJson(response, 502, {
        error: `The AI provider returned HTTP ${upstream.status}. Check the API key, model access, and quota.`,
      });
      return;
    }

    const result = await upstream.json();
    const reply = result.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? '')
      .join('')
      .trim();

    if (!reply) {
      sendJson(response, 502, { error: 'The AI provider returned no text. Please try again.' });
      return;
    }

    sendJson(response, 200, { reply });
  } catch (error) {
    const timedOut = error.name === 'TimeoutError';
    sendJson(response, 502, {
      error: timedOut
        ? 'The AI provider took too long to respond. Please try again.'
        : 'Could not reach the AI provider. Check the server connection and try again.',
    });
  }
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);

  if (request.method === 'GET' && url.pathname === '/health') {
    sendJson(response, 200, { status: 'ok' });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/chat') {
    if (isRateLimited()) {
      sendJson(
        response,
        429,
        { error: 'TRATE is in limited test mode. Please wait a minute before trying again.' },
        { 'Retry-After': '60' },
      );
      return;
    }

    await handleChat(request, response);
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`TRATE API listening on port ${PORT}`);
});
