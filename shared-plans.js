"use strict";

const { createHash, randomBytes, randomUUID } = require("node:crypto");

const TABLE = "shared_plans";
const MAX_PLAN_BYTES = 500_000;

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > MAX_PLAN_BYTES + 1024) {
      const error = new Error("La solicitud es demasiado grande.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("El contenido de la solicitud no es JSON válido.");
    error.status = 400;
    throw error;
  }
}

function readConfig() {
  const baseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !serviceKey) return null;
  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("SUPABASE_URL no es una URL válida.");
  }
  if (parsed.protocol !== "https:") throw new Error("SUPABASE_URL debe usar HTTPS.");
  return { baseUrl: parsed.origin, serviceKey };
}

async function databaseRequest(path, options = {}) {
  const config = readConfig();
  if (!config) {
    const error = new Error("La sincronización todavía no está configurada.");
    error.status = 503;
    throw error;
  }
  let response;
  try {
    response = await fetch(new URL(`/rest/v1/${TABLE}${path}`, config.baseUrl), {
      ...options,
      headers: {
        apikey: config.serviceKey,
        Authorization: `Bearer ${config.serviceKey}`,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
  } catch {
    const error = new Error("No se pudo conectar con el almacenamiento en la nube.");
    error.status = 502;
    throw error;
  }
  if (!response.ok) {
    console.error(`Supabase shared plans request failed with status ${response.status}.`);
    const error = new Error("No se pudo guardar el plan en la nube.");
    error.status = 502;
    throw error;
  }
  return response.status === 204 ? [] : response.json();
}

function planFrom(body) {
  const plan = body && body.plan;
  if (!plan || typeof plan !== "object" || Array.isArray(plan)
      || typeof plan.name !== "string"
      || typeof plan.goal !== "number"
      || !Array.isArray(plan.budget)) {
    const error = new Error("El plan no tiene el formato esperado.");
    error.status = 400;
    throw error;
  }
  if (Buffer.byteLength(JSON.stringify(plan), "utf8") > MAX_PLAN_BYTES) {
    const error = new Error("El plan es demasiado grande para compartir.");
    error.status = 413;
    throw error;
  }
  return plan;
}

function credential(request) {
  const match = request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/);
  if (!match) {
    const error = new Error("El enlace de acceso no es válido.");
    error.status = 401;
    throw error;
  }
  return createHash("sha256").update(match[1]).digest("hex");
}

function validId(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

async function findPlan(id, tokenHash) {
  const query = new URLSearchParams({
    id: `eq.${id}`,
    token_hash: `eq.${tokenHash}`,
  select: "data,updated_at,version"
  });
  const rows = await databaseRequest(`?${query}`);
  return rows[0] || null;
}

async function handleSharedPlanRequest(request, response) {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname === "/api/shared-plans" && request.method === "POST") {
    try {
      const body = await readJson(request);
      const plan = planFrom(body);
      const id = randomUUID();
      const token = randomBytes(32).toString("base64url");
      const rows = await databaseRequest("", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ id, token_hash: createHash("sha256").update(token).digest("hex"), data: plan })
      });
      if (!Array.isArray(rows) || !Number.isSafeInteger(rows[0]?.version)) throw new Error("Supabase no devolvió el plan guardado.");
      sendJson(response, 201, { id, token, version: rows[0].version });
    } catch (error) {
      if (!error.status) console.error("Could not create shared plan.", error.message);
      sendJson(response, error.status || 502, { error: error.message || "No se pudo crear el plan compartido." });
    }
    return true;
  }

  const match = url.pathname.match(/^\/api\/shared-plans\/([^/]+)$/);
  if (!match || !["DELETE", "GET", "PUT"].includes(request.method)) return false;
  if (!validId(match[1])) {
    sendJson(response, 400, { error: "El identificador del plan no es válido." });
    return true;
  }

  try {
    const tokenHash = credential(request);
    if (request.method === "GET") {
      const row = await findPlan(match[1], tokenHash);
      if (!row) {
        sendJson(response, 404, { error: "No se encontró el plan o el enlace ya no es válido." });
        return true;
      }
      sendJson(response, 200, { plan: row.data, version: row.version });
      return true;
    }

    if (request.method === "DELETE") {
      const current = await findPlan(match[1], tokenHash);
      if (!current) {
        sendJson(response, 404, { error: "No se encontró el plan o el enlace ya no es válido." });
        return true;
      }
      const query = new URLSearchParams({ id: `eq.${match[1]}`, token_hash: `eq.${tokenHash}`, select: "id" });
      await databaseRequest(`?${query}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
      response.writeHead(204);
      response.end();
      return true;
    }

    const body = await readJson(request);
    const plan = planFrom(body);
    if (!Number.isSafeInteger(body.version) || body.version < 1) {
      sendJson(response, 400, { error: "Falta la versión actual del plan." });
      return true;
    }
    const query = new URLSearchParams({
      id: `eq.${match[1]}`,
      token_hash: `eq.${tokenHash}`,
      version: `eq.${body.version}`,
      select: "version"
    });
    const rows = await databaseRequest(`?${query}`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ data: plan, version: body.version + 1, updated_at: new Date().toISOString() })
    });
    if (Number.isSafeInteger(rows[0]?.version)) {
      sendJson(response, 200, { version: rows[0].version });
      return true;
    }
    const latest = await findPlan(match[1], tokenHash);
    if (!latest) {
      sendJson(response, 404, { error: "No se encontró el plan o el enlace ya no es válido." });
      return true;
    }
    sendJson(response, 409, {
      error: "Este plan se modificó en otro dispositivo. Vuelve a cargarlo para ver los cambios.",
      plan: latest.data,
      version: latest.version
    });
  } catch (error) {
    if (!error.status) console.error("Could not access shared plan.", error.message);
    sendJson(response, error.status || 502, { error: error.message || "No se pudo sincronizar el plan." });
  }
  return true;
}

module.exports = { handleSharedPlanRequest };
