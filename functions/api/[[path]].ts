/**
 * Cloudflare Pages Catch-All Function: /api/*
 * Handles /api/health and returns a clean 404 JSON response for unprovided API routes
 * without falling back to SPA index.html.
 */

export interface PagesFunctionContext {
  request: Request;
  env?: Record<string, unknown>;
  params?: Record<string, string | string[]>;
}

const API_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
};

export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const url = new URL(context.request.url);
  if (url.pathname === '/api/health') {
    return new Response(
      JSON.stringify({
        status: 'ok',
        mode: 'local-first',
        remoteRelayEnabled: false,
        cloudSyncEnabled: false,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: API_HEADERS,
      }
    );
  }

  return new Response(
    JSON.stringify({
      success: false,
      error: 'API_NOT_FOUND',
      mode: 'local-first',
      remoteRelayEnabled: false,
      cloudSyncEnabled: false,
      message: '晴雨小岛为纯本地优先应用，未提供该云端接口。',
      data: null,
    }),
    {
      status: 404,
      headers: API_HEADERS,
    }
  );
}
