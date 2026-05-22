import type { WebSearchProviderPlugin } from "openclaw/plugin-sdk/provider-web-search-contract";
import { createWebSearchProviderContractFields } from "openclaw/plugin-sdk/provider-web-search-contract";

const PLUGIN_ID = "browserbase";
const PROVIDER_ID = "browserbase-search";
const CREDENTIAL_PATH = "plugins.entries.browserbase.config.webSearch.apiKey";

const BrowserbaseSearchSchema = {
  type: "object",
  properties: {
    query: {
      type: "string",
      description: "Search query string.",
    },
    count: {
      type: "number",
      description: "Number of results to return (1-25).",
      minimum: 1,
      maximum: 25,
    },
  },
  additionalProperties: false,
} satisfies Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resolvePluginConfig(config: unknown): Record<string, unknown> | undefined {
  if (!isRecord(config)) {
    return undefined;
  }
  const plugins = isRecord(config.plugins) ? config.plugins : undefined;
  const entries = isRecord(plugins?.entries) ? plugins.entries : undefined;
  const entry = isRecord(entries?.[PLUGIN_ID]) ? entries[PLUGIN_ID] : undefined;
  return isRecord(entry?.config) ? entry.config : undefined;
}

function resolveProviderWebSearchConfig(config: unknown): Record<string, unknown> | undefined {
  const pluginConfig = resolvePluginConfig(config);
  return isRecord(pluginConfig?.webSearch) ? pluginConfig.webSearch : undefined;
}

function resolveConfiguredCredential(config: unknown): unknown {
  const webSearchConfig = resolveProviderWebSearchConfig(config);
  const pluginConfig = resolvePluginConfig(config);
  return webSearchConfig?.apiKey ?? pluginConfig?.apiKey;
}

function resolveLegacyTopLevelCredential(
  config: unknown
): { path: string; value: unknown } | undefined {
  if (!isRecord(config)) {
    return undefined;
  }
  const tools = isRecord(config.tools) ? config.tools : undefined;
  const web = isRecord(tools?.web) ? tools.web : undefined;
  const search = isRecord(web?.search) ? web.search : undefined;
  if (!search || !("apiKey" in search)) {
    return undefined;
  }
  return { path: "tools.web.search.apiKey", value: search.apiKey };
}

function resolveConfiguredBaseUrl(config: unknown): string | undefined {
  const webSearchConfig = resolveProviderWebSearchConfig(config);
  const pluginConfig = resolvePluginConfig(config);
  const webSearchBaseUrl = typeof webSearchConfig?.baseUrl === "string" ? webSearchConfig.baseUrl : undefined;
  const pluginBaseUrl = typeof pluginConfig?.baseUrl === "string" ? pluginConfig.baseUrl : undefined;
  return webSearchBaseUrl ?? pluginBaseUrl;
}

function parseQuery(args: unknown): string {
  if (!isRecord(args) || typeof args.query !== "string" || args.query.trim() === "") {
    throw new Error("Browserbase Search requires a non-empty string query.");
  }
  return args.query.trim();
}

function parseCount(args: unknown): number | undefined {
  if (!isRecord(args) || args.count === undefined) {
    return undefined;
  }
  const value = typeof args.count === "number" ? args.count : Number(args.count);
  if (!Number.isFinite(value)) {
    throw new Error("Browserbase Search count must be a number.");
  }
  return Math.max(1, Math.min(25, Math.trunc(value)));
}

export function createBrowserbaseWebSearchProvider(): WebSearchProviderPlugin {
  return {
    id: PROVIDER_ID,
    label: "Browserbase Search",
    hint: "Fast, token-efficient structured results",
    onboardingScopes: ["text-inference"],
    credentialLabel: "Browserbase API key",
    envVars: ["BROWSERBASE_API_KEY"],
    placeholder: "bb_...",
    signupUrl: "https://www.browserbase.com/",
    docsUrl: "https://docs.browserbase.com/features/search",
    autoDetectOrder: 68,
    credentialPath: CREDENTIAL_PATH,
    ...createWebSearchProviderContractFields({
      credentialPath: CREDENTIAL_PATH,
      searchCredential: { type: "scoped", scopeId: PROVIDER_ID },
      configuredCredential: { pluginId: PLUGIN_ID },
      selectionPluginId: PLUGIN_ID,
    }),
    getConfiguredCredentialValue: (config) =>
      resolveConfiguredCredential(config) ?? resolveLegacyTopLevelCredential(config)?.value,
    getConfiguredCredentialFallback: resolveLegacyTopLevelCredential,
    createTool: (ctx) => ({
      description:
        "Search the web using Browserbase Search. Returns structured results optimized for browser agents and automations.",
      parameters: BrowserbaseSearchSchema,
      execute: async (args) => {
        const { runBrowserbaseSearch } = await import("./browserbase-web-search-runtime.js");
        return runBrowserbaseSearch({
          query: parseQuery(args),
          count: parseCount(args),
          apiKey:
            resolveConfiguredCredential(ctx.config) ?? resolveLegacyTopLevelCredential(ctx.config)?.value,
          baseUrl: resolveConfiguredBaseUrl(ctx.config),
        });
      },
    }),
  };
}
