"use strict";

const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { test } = require("node:test");
const { handleSharedPlanRequest } = require("../shared-plans");

test("shared plan links authorize reads and reject stale edits", async t => {
  const rows = new Map();
  const originalFetch = global.fetch;
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://test-project.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "server-only-test-key";
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(url.pathname, "/rest/v1/shared_plans");
    assert.equal(options.headers.apikey, process.env.SUPABASE_SERVICE_ROLE_KEY);
    const method = options.method || "GET";
    if (method === "POST") {
      const row = { ...JSON.parse(options.body), updated_at: "2026-01-01T00:00:00.000Z", version: 1 };
      rows.set(row.id, row);
      return Response.json([row], { status: 201 });
    }

    const id = url.searchParams.get("id").slice(3);
    const row = rows.get(id);
    if (!row || row.token_hash !== url.searchParams.get("token_hash").slice(3)) return Response.json([]);
    if (method === "PATCH") {
      const expected = Number(url.searchParams.get("version").slice(3));
      if (row.version !== expected) return Response.json([]);
      row.data = JSON.parse(options.body).data;
      row.version += 1;
      row.updated_at = "2026-01-01T00:00:01.000Z";
      return Response.json([{ version: row.version }]);
    }
    if (method === "DELETE") {
      rows.delete(id);
      return new Response(null, { status: 204 });
    }
    return Response.json([{ data: row.data, version: row.version }]);
  };

  const server = createServer((request, response) => {
    handleSharedPlanRequest(request, response).then(matched => {
      if (!matched) {
        response.writeHead(404);
        response.end();
      }
    }).catch(error => {
      response.writeHead(500);
      response.end(error.message);
    });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    global.fetch = originalFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const plan = { name: "Ahorro compartido", goal: 1000, budget: [] };
  const create = await originalFetch(`${baseUrl}/api/shared-plans`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan })
  });
  assert.equal(create.status, 201);
  const share = await create.json();
  assert.match(share.token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(rows.get(share.id).token_hash, share.token);

  const unauthorized = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`);
  assert.equal(unauthorized.status, 401);

  const read = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`, {
    headers: { Authorization: `Bearer ${share.token}` }
  });
  assert.equal(read.status, 200);
  const latest = await read.json();

  const update = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${share.token}` },
    body: JSON.stringify({ plan: { ...plan, goal: 1500 }, version: latest.version })
  });
  assert.equal(update.status, 200);

  const staleUpdate = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${share.token}` },
    body: JSON.stringify({ plan: { ...plan, goal: 2000 }, version: latest.version })
  });
  assert.equal(staleUpdate.status, 409);
  assert.equal((await staleUpdate.json()).plan.goal, 1500);

  const revoke = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${share.token}` }
  });
  assert.equal(revoke.status, 204);
  const revoked = await originalFetch(`${baseUrl}/api/shared-plans/${share.id}`, {
    headers: { Authorization: `Bearer ${share.token}` }
  });
  assert.equal(revoked.status, 404);
});
