import {
  resolveSiteName,
  withTrustedWebSearchEndpoint,
  wrapWebContent,
} from "openclaw/plugin-sdk/provider-web-search";

const DEFAULT_ENDPOINT = "https://api.browserbase.com/v1/search";
const DEFAULT_TIMEOUT_SECONDS = 20;
const DEFAULT_RESULT_COUNT = 10;

type BrowserbaseSearchResult = {
  id?: unknown;
  url?: unknown;
  title?: unknown;
  author?: unknown;
  publishedDate?: unknown;
  image?: unknown;
  favicon?: unknown;
};

type BrowserbaseSearchResponse = {
  requestId?: unknown;
  query?: unknown;
  results?: unknown;
};

function normalizeEndpoint(baseUrl?: string): string {
  if (!baseUrl || baseUrl.trim() === "") {
    return DEFAULT_ENDPOINT;
  }

  const trimmed = baseUrl.trim().replace(/\/+$/, "");
  if (trimmed.endsWith("/v1/search")) {
    return trimmed;
  }
  if (trimmed.endsWith("/v1")) {
    return `${trimmed}/search`;
  }
  return `${trimmed}/v1/search`;
}

function resolveApiKey(apiKey: unknown): string {
  if (typeof apiKey === "string" && apiKey.trim() !== "") {
    return apiKey.trim();
  }

  if (typeof process.env.BROWSERBASE_API_KEY === "string" && process.env.BROWSERBASE_API_KEY.trim()) {
    return process.env.BROWSERBASE_API_KEY.trim();
  }

  throw new Error(
    "Browserbase Search needs a Browserbase API key. Configure plugins.entries.browserbase.config.webSearch.apiKey, plugins.entries.browserbase.config.apiKey, or BROWSERBASE_API_KEY."
  );
}

function normalizeCount(count?: number): number {
  if (typeof count !== "number" || !Number.isFinite(count)) {
    return DEFAULT_RESULT_COUNT;
  }
  return Math.max(1, Math.min(25, Math.trunc(count)));
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function normalizeResults(value: unknown): BrowserbaseSearchResult[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (entry): entry is BrowserbaseSearchResult =>
      typeof entry === "object" && entry !== null && !Array.isArray(entry)
  );
}

export async function runBrowserbaseSearch(params: {
  query: string;
  count?: number;
  apiKey?: unknown;
  baseUrl?: string;
}): Promise<Record<string, unknown>> {
  const apiKey = resolveApiKey(params.apiKey);
  const endpoint = normalizeEndpoint(params.baseUrl);
  const count = normalizeCount(params.count);
  const startedAt = Date.now();

  const response = await withTrustedWebSearchEndpoint(
    {
      url: endpoint,
      timeoutSeconds: DEFAULT_TIMEOUT_SECONDS,
      init: {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-bb-api-key": apiKey,
        },
        body: JSON.stringify({
          query: params.query,
          numResults: count,
        }),
      },
    },
    async (rawResponse) => {
      if (!rawResponse.ok) {
        const detail = await rawResponse.text();
        throw new Error(
          `Browserbase Search API error (${rawResponse.status}): ${detail || rawResponse.statusText}`
        );
      }
      return (await rawResponse.json()) as BrowserbaseSearchResponse;
    }
  );

  const results = normalizeResults(response.results).map((result) => {
    const url = readString(result.url) ?? "";
    const title = readString(result.title) ?? (url || "Untitled");
    const author = readString(result.author);
    const publishedDate = readString(result.publishedDate);
    const image = readString(result.image);
    const favicon = readString(result.favicon);

    return {
      id: readString(result.id),
      url,
      title: wrapWebContent(title, "web_search"),
      snippet: "",
      siteName: url ? resolveSiteName(url) || undefined : undefined,
      ...(author ? { author } : {}),
      ...(publishedDate ? { publishedDate } : {}),
      ...(image ? { image } : {}),
      ...(favicon ? { favicon } : {}),
    };
  });

  return {
    requestId: readString(response.requestId),
    query: readString(response.query) ?? params.query,
    provider: "browserbase-search",
    count: results.length,
    tookMs: Date.now() - startedAt,
    externalContent: {
      untrusted: true,
      source: "web_search",
      provider: "browserbase-search",
      wrapped: true,
    },
    results,
  };
}
