const path = require("node:path");
const express = require("express");
const cors = require("cors");

require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const app = express();
const port = process.env.PORT || 5000;
const token = process.env.GITHUB_TOKEN?.trim();
const cache = new Map();
const pending = new Map();
const profileFields = [
  "login", "avatar_url", "html_url", "name", "bio", "location", "blog",
  "followers", "following", "public_repos", "public_gists", "created_at",
];
const rateHeaders = [
  "x-ratelimit-limit",
  "x-ratelimit-remaining",
  "x-ratelimit-reset",
  "retry-after",
];

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN?.split(",").map((origin) => origin.trim()) ||
    ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173", "http://127.0.0.1:4173"],
  methods: ["GET"],
  exposedHeaders: rateHeaders,
}));

app.get(/^\/api\/github(\/.*)$/, async (req, res) => {
  const endpoint = req.params[0].toLowerCase();
  if (endpoint !== "/rate_limit" && !/^\/users\/[a-z0-9-]+(?:\/repos|\/events\/public)?$/.test(endpoint)) {
    return res.status(400).json({ message: "This GitHub endpoint is not supported by the dashboard." });
  }

  if (!token) {
    return res.status(503).json({ message: "The GitHub backend needs GITHUB_TOKEN in server/.env. Restart it after setting the token." });
  }

  const url = new URL(endpoint, "https://api.github.com");
  if (endpoint.endsWith("/repos")) {
    url.searchParams.set("type", "public");
    url.searchParams.set("sort", "updated");
    url.searchParams.set("direction", "desc");
    url.searchParams.set("page", /^[1-5]$/.test(req.query.page) ? req.query.page : "1");
  }
  if (endpoint.endsWith("/repos") || endpoint.endsWith("/events/public")) {
    url.searchParams.set("per_page", "100");
  }

  try {
    const result = await getGitHubResponse(url);
    res.set(result.headers);
    return res.status(result.status).json(result.body);
  } catch (error) {
    const timedOut = error.name === "TimeoutError";
    return res.status(timedOut ? 504 : 502).json({
      message: timedOut
        ? "GitHub did not respond before the backend timeout. Please try again."
        : "The backend could not get a valid response from GitHub. Please try again.",
    });
  }
});

function getGitHubResponse(url) {
  const key = url.href;
  const cached = cache.get(key);
  if (cached?.expiresAt > Date.now()) return cached.result;
  cache.delete(key);

  if (!pending.has(key)) {
    const request = fetchGitHub(url)
      .then((result) => {
        if (result.status === 200) {
          if (cache.size >= 256) cache.delete(cache.keys().next().value);
          const ttl = url.pathname === "/rate_limit" ? 10_000 : 60_000;
          cache.set(key, { result, expiresAt: Date.now() + ttl });
        }
        return result;
      })
      .finally(() => pending.delete(key));
    pending.set(key, request);
  }

  return pending.get(key);
}

async function fetchGitHub(url) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "error",
    signal: AbortSignal.timeout(12_000),
  });

  const headers = {};
  for (const name of rateHeaders) {
    const value = response.headers.get(name);
    if (value !== null) headers[name] = value;
  }

  let body = await response.json().catch((error) => {
    if (!response.ok && error instanceof SyntaxError) return null;
    throw error;
  });
  if (!response.ok) {
    const message = typeof body?.message === "string"
      ? body.message.split(token).join("[redacted]")
      : `HTTP ${response.status}`;
    body = {
      message: response.status === 401
        ? "GitHub rejected the backend token. Check GITHUB_TOKEN in server/.env and restart the backend."
        : `GitHub: ${message}`,
    };
  } else if (url.pathname.endsWith("/repos")) {
    body = body.filter((repository) => repository.private === false);
  } else if (/^\/users\/[^/]+$/.test(url.pathname)) {
    body = Object.fromEntries(profileFields.map((field) => [field, body[field]]));
  }

  return { status: response.status, headers, body };
}

app.listen(Number(port), process.env.HOST || "127.0.0.1", () => {
  console.log(`GitHub backend listening on port ${port}`);
});
