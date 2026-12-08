const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(JSON.stringify(data), { ...init, headers });
}

const ITUNES_HEADERS = {
  Accept: "application/json",
  "User-Agent":
    "Mozilla/5.0 (compatible; AKBIntroQuiz/1.0; +https://akb-intro-quiz.vickfct.workers.dev)",
};

async function itunesLookup(ids) {
  const url =
    "https://itunes.apple.com/lookup?id=" +
    encodeURIComponent(ids.join(",")) +
    "&country=jp";
  const res = await fetch(url, { headers: ITUNES_HEADERS });
  if (!res.ok) throw new Error("iTunes lookup failed: " + res.status);
  return res.json();
}

async function itunesSearch(term) {
  const url =
    "https://itunes.apple.com/search?term=" +
    encodeURIComponent(term) +
    "&country=jp&media=music&entity=song&limit=8";
  const res = await fetch(url, { headers: ITUNES_HEADERS });
  if (!res.ok) throw new Error("iTunes search failed: " + res.status);
  return res.json();
}

const NON_VOCAL = /(?:off\s*vocal|カラオケ|instrumental)/i;

function pickPreview(results) {
  return (
    (results || []).find(
      (r) => r.previewUrl && !NON_VOCAL.test(r.trackName || ""),
    ) || null
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (url.pathname === "/api/itunes" && request.method === "GET") {
      try {
        const id = url.searchParams.get("id");
        const term = url.searchParams.get("term");
        let picked = null;
        if (id) {
          const ids = id
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 6);
          const data = await itunesLookup(ids);
          picked = pickPreview(data.results);
        }
        if (!picked?.previewUrl && term) {
          const data = await itunesSearch(term);
          picked = pickPreview(data.results);
        }
        if (!picked) {
          return json(
            { previewUrl: "", artworkUrl: "", trackName: "" },
            {
              headers: { "Cache-Control": "public, max-age=300" },
            },
          );
        }
        return json(
          {
            previewUrl: picked.previewUrl || "",
            artworkUrl: String(picked.artworkUrl100 || "").replace(
              /\/\d+x\d+(?:bb)?\./,
              "/300x300bb.",
            ),
            trackName: picked.trackName || "",
            trackViewUrl: picked.trackViewUrl || "",
          },
          {
            headers: { "Cache-Control": "public, max-age=3600" },
          },
        );
      } catch (err) {
        // Apple often blocks Workers egress (403). Client falls back to JSONP.
        return json(
          {
            previewUrl: "",
            artworkUrl: "",
            trackName: "",
            error: String(err?.message || err),
            clientFallback: true,
          },
          {
            status: 200,
            headers: { "Cache-Control": "public, max-age=60" },
          },
        );
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "Not found" }, { status: 404 });
    }

    return env.ASSETS.fetch(request);
  },
};
