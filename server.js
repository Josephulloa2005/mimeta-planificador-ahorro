const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleSharedPlanRequest } = require("./shared-plans");

const publicDir = path.join(__dirname, "public");
const port = Number(process.env.PORT || 3000);

http.createServer(async (request, response) => {
  if (await handleSharedPlanRequest(request, response)) return;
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
