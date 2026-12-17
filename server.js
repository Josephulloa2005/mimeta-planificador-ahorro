const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleSharedPlanRequest } = require("./shared-plans");

const publicDir = path.join(__dirname, "public");
const port = Number(process.env.PORT || 3000);

async function generate(request, response) {
  let body = "";
  request.on("data", chunk => {
    body += chunk;
    if (body.length > 200000) request.destroy();
  });
  request.on("end", async () => {
    try {
      const data = JSON.parse(body);
      if (!data.apiKey || !data.prompt) {
        sendJson(response, 400, { error: "Completa la clave API y la solicitud." });
        return;
      }
      const ai = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Authorization": `Bearer ${data.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: data.model || "gpt-4o-mini",
          temperature: 0.35,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "Eres un asesor financiero conservador. Devuelve datos realistas en JSON válido. No inventes garantías bancarias." },
            { role: "user", content: data.prompt }
          ]
        })
      });
      const text = await ai.text();
      if (!ai.ok) return sendJson(response, ai.status, { error: text.slice(0, 1000) });
      const json = JSON.parse(text);
      const content = json.choices?.[0]?.message?.content;
      if (!content) return sendJson(response, 502, { error: "La IA no devolvió contenido." });
      try { sendJson(response, 200, { plan: JSON.parse(content) }); }
      catch { sendJson(response, 502, { error: "La IA no devolvió JSON válido.", content }); }
    } catch (error) {
      sendJson(response, 500, { error: error.message || "No se pudo generar el plan." });
    }
  });
}

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

http.createServer(async (request, response) => {
  if (await handleSharedPlanRequest(request, response)) return;
  if (request.method === "POST" && request.url === "/api/generate") return generate(request, response);
  const relative = request.url === "/" ? "/index.html" : request.url.split("?")[0];
  const file = path.resolve(publicDir, `.${relative}`);
  const fromPublic = path.relative(publicDir, file);
  if (fromPublic.startsWith("..") || path.isAbsolute(fromPublic)) { response.writeHead(403); return response.end("Forbidden"); }
  fs.readFile(file, (error, content) => {
    if (error) { response.writeHead(error.code === "ENOENT" ? 404 : 500); return response.end(error.code === "ENOENT" ? "No encontrado" : "Error"); }
    const types = {
      ".html": "text/html; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".js": "text/javascript; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".webmanifest": "application/manifest+json; charset=utf-8",
      ".svg": "image/svg+xml",
      ".png": "image/png"
    };
    response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    response.end(content);
  });
}).listen(port, () => console.log(`Planificador disponible en http://localhost:${port}`));
