import http from 'http';
import request from 'supertest';
import { io as ioClient } from 'socket.io-client';
import { setupDB, clearDB, teardownDB } from './setup.js';

let app;
let server;
let port;

beforeAll(async () => {
  await setupDB();
  app = (await import('../src/app.js')).default;
  const { initSocket } = await import('../src/socket.js');
  server = http.createServer(app);
  initSocket(server);
  await new Promise((r) => server.listen(0, r));
  port = server.address().port;
});
afterEach(clearDB);
afterAll(async () => {
  (await import('../src/socket.js')).getIO().close();
  await new Promise((r) => server.close(r));
  await teardownDB();
});

async function register(name) {
  const res = await request(app).post('/api/auth/register').send({ name, email: `${name}@x.com`, password: 'secret123' });
  return { token: res.body.token, id: res.body.user._id };
}

const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('Chat REST API', () => {
  it('creates a 1:1 conversation only once', async () => {
    const a = await register('alice');
    const b = await register('bob');
    const first = await request(app).post('/api/conversations').set(auth(a.token)).send({ userId: b.id });
    expect(first.status).toBe(201);
    const again = await request(app).post('/api/conversations').set(auth(b.token)).send({ userId: a.id });
    expect(again.status).toBe(200);
    expect(again.body._id).toBe(first.body._id);
  });

  it('sends messages, tracks unread counts and marks read', async () => {
    const a = await register('alice');
    const b = await register('bob');
    const { body: conv } = await request(app).post('/api/conversations').set(auth(a.token)).send({ userId: b.id });
    await request(app).post(`/api/conversations/${conv._id}/messages`).set(auth(a.token)).send({ text: 'Hello Bob' });
    await request(app).post(`/api/conversations/${conv._id}/messages`).set(auth(a.token)).send({ text: 'You there?' });

    let list = await request(app).get('/api/conversations').set(auth(b.token));
    expect(list.body[0].unread).toBe(2);
    expect(list.body[0].lastMessage.text).toBe('You there?');

    await request(app).post(`/api/conversations/${conv._id}/read`).set(auth(b.token));
    list = await request(app).get('/api/conversations').set(auth(b.token));
    expect(list.body[0].unread).toBe(0);
  });

  it('blocks non-participants from reading messages', async () => {
    const a = await register('alice');
    const b = await register('bob');
    const c = await register('carol');
    const { body: conv } = await request(app).post('/api/conversations').set(auth(a.token)).send({ userId: b.id });
    const res = await request(app).get(`/api/conversations/${conv._id}/messages`).set(auth(c.token));
    expect(res.status).toBe(404);
  });

  it('creates a group conversation', async () => {
    const a = await register('alice');
    const b = await register('bob');
    const c = await register('carol');
    const res = await request(app).post('/api/conversations').set(auth(a.token)).send({ name: 'Team', participants: [b.id, c.id] });
    expect(res.status).toBe(201);
    expect(res.body.isGroup).toBe(true);
    expect(res.body.participants).toHaveLength(3);
  });
});

describe('Socket.io', () => {
  it('rejects unauthenticated sockets', async () => {
    const socket = ioClient(`http://localhost:${port}`, { auth: { token: 'bad' }, transports: ['websocket'] });
    const err = await new Promise((r) => socket.on('connect_error', r));
    expect(err.message).toBe('Unauthorized');
    socket.close();
  });

  it('delivers new messages in real time', async () => {
    const a = await register('alice');
    const b = await register('bob');
    const { body: conv } = await request(app).post('/api/conversations').set(auth(a.token)).send({ userId: b.id });

    const socket = ioClient(`http://localhost:${port}`, { auth: { token: b.token }, transports: ['websocket'] });
    await new Promise((r) => socket.on('connect', r));
    await new Promise((r) => setTimeout(r, 100)); // allow room joins to finish

    const received = new Promise((r) => socket.on('message:new', r));
    await request(app).post(`/api/conversations/${conv._id}/messages`).set(auth(a.token)).send({ text: 'Realtime!' });
    const msg = await received;
    expect(msg.text).toBe('Realtime!');
    expect(msg.sender.name).toBe('alice');
    socket.close();
  });
});
