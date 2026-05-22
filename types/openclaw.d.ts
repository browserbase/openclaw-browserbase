declare module "openclaw/plugin-sdk" {
  export interface WebSearchProviderLike {
    id: string;
  }

  export interface OpenClawLogger {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string, ...args: unknown[]) => void;
    debug: (msg: string) => void;
  }

  export interface OpenClawPluginApi {
    pluginConfig: unknown;
    config?: unknown;
    logger: OpenClawLogger;
    registerCli: (handler: ({ program }: { program: any }) => void, options?: any) => void;
    registerWebSearchProvider?: (provider: WebSearchProviderLike) => void;
    registerService?: (service: {
      id: string;
      start?: () => void | Promise<void>;
      stop?: () => void | Promise<void>;
    }) => void;
  }
}

declare module "openclaw/plugin-sdk/provider-web-search-contract" {
  export type WebSearchProviderToolDefinition = {
    description: string;
    parameters: Record<string, unknown>;
    execute: (args: unknown) => Promise<Record<string, unknown>>;
  };

  export type WebSearchProviderPlugin = {
    id: string;
    label: string;
    hint?: string;
    onboardingScopes?: Array<"text-inference">;
    credentialLabel?: string;
    envVars?: string[];
    placeholder?: string;
    signupUrl?: string;
    docsUrl?: string;
    autoDetectOrder?: number;
    credentialPath?: string;
    getConfiguredCredentialValue?: (config?: unknown) => unknown;
    getConfiguredCredentialFallback?: (config?: unknown) => { path: string; value: unknown } | undefined;
    createTool: (ctx: { config?: unknown; searchConfig?: Record<string, unknown> }) => WebSearchProviderToolDefinition;
  };

  export function createWebSearchProviderContractFields(args: {
    credentialPath: string;
    searchCredential?: { type: "scoped"; scopeId: string } | { type: "top-level" };
    configuredCredential?: { pluginId: string };
    selectionPluginId?: string;
  }): Record<string, unknown>;
}

declare module "openclaw/plugin-sdk/provider-web-search" {
  export function withTrustedWebSearchEndpoint<T>(
    options: {
      url: string;
      timeoutSeconds?: number;
      init?: RequestInit;
    },
    handler: (response: Response) => Promise<T>
  ): Promise<T>;

  export function wrapWebContent(value: string, source: string): string;
  export function resolveSiteName(url: string): string | undefined;
}
