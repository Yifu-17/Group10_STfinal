// Seed the local backend with the demo user the official E2E suite expects
// (it was written against api.realworld.show, which has `johndoe` + articles).
// Safe to run repeatedly. Usage: bun scripts/seed.ts
const API = process.env.API_BASE ?? 'http://localhost:3000/api';
const user = { username: 'johndoe', email: 'johndoe@example.com', password: 'password123' };

async function post(path: string, body: unknown, token?: string) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Token ${token}` }) },
    body: JSON.stringify(body),
  });
  return { ok: res.ok, data: await res.json() };
}

// Register; if the user already exists, log in instead.
let res = await post('/users', { user });
if (!res.ok) res = await post('/users/login', { user: { email: user.email, password: user.password } });
if (!res.ok) throw new Error(`cannot register or log in johndoe: ${JSON.stringify(res.data)}`);
const token: string = res.data.user.token;

const count = async () => (await (await fetch(`${API}/articles?author=johndoe`)).json()).articlesCount;
if ((await count()) === 0) {
  const article = { title: 'Welcome to Conduit', description: 'Seed article', body: 'Seeded for the E2E suite.', tagList: ['welcome'] };
  const created = await post('/articles', { article }, token);
  if (!created.ok) throw new Error(`cannot create seed article: ${JSON.stringify(created.data)}`);
}

console.log(`seeded johndoe (${await count()} article(s))`);
