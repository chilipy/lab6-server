const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { mkdir, appendFile } = require('node:fs/promises');
const fastify = require('fastify')({
  logger: true,
  bodyLimit: 10 * 1024
});

const HOST = '0.0.0.0';
const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const FEEDBACK_FILE = path.join(DATA_DIR, 'feedback.jsonl');

fastify.register(require('@fastify/static'), {
  root: PUBLIC_DIR,
  prefix: '/'
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

fastify.post('/api/contact', async (request, reply) => {
  const body = request.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return reply.code(400).send({ ok: false, error: 'Request body must be a JSON object.' });
  }

  const { name, email, subject, message, rating } = body;

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof subject !== 'string' ||
    typeof message !== 'string'
  ) {
    return reply.code(400).send({ ok: false, error: 'Fields name, email, subject, and message must be strings.' });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim();
  const cleanSubject = subject.trim();
  const cleanMessage = message.trim();

  if (!cleanName || cleanName.length > 100) {
    return reply.code(400).send({ ok: false, error: 'Name is required (max 100 chars).' });
  }
  if (!cleanEmail || cleanEmail.length > 150 || !EMAIL_REGEX.test(cleanEmail)) {
    return reply.code(400).send({ ok: false, error: 'A valid email address is required.' });
  }
  if (!cleanSubject || cleanSubject.length > 150) {
    return reply.code(400).send({ ok: false, error: 'Subject is required (max 150 chars).' });
  }
  if (!cleanMessage || cleanMessage.length > 2000) {
    return reply.code(400).send({ ok: false, error: 'Message is required (max 2000 chars).' });
  }

  const parsedRating = typeof rating === 'number' ? rating : Number(rating);
  if (!Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
    return reply.code(400).send({ ok: false, error: 'Rating must be an integer between 1 and 5.' });
  }

  const record = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    name: cleanName,
    email: cleanEmail,
    subject: cleanSubject,
    message: cleanMessage,
    rating: parsedRating
  };

  try {
    await mkdir(DATA_DIR, { recursive: true });
    await appendFile(FEEDBACK_FILE, JSON.stringify(record) + '\n', 'utf8');
    return reply.code(201).send({
      ok: true,
      message: 'Feedback saved locally.',
      id: record.id
    });
  } catch (err) {
    request.log.error(err, 'Failed to save feedback');
    return reply.code(500).send({
      ok: false,
      error: 'Internal server error while saving feedback.'
    });
  }
});

const start = async () => {
  try {
    await fastify.listen({ port: PORT, host: HOST });
    console.log(`Server running at http://localhost:${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();