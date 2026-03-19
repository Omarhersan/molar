interface ResponseOptions {
  status?: number;
  cacheSeconds?: number;
  isPrivate?: boolean;
}

export function jsonResponse(data: unknown, options: ResponseOptions = {}): Response {
  const { status = 200, cacheSeconds, isPrivate = false } = options;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cacheSeconds !== undefined && cacheSeconds > 0) {
    const scope = isPrivate ? 'private' : 'public';
    headers['Cache-Control'] = `${scope}, max-age=${cacheSeconds}`;
  }
  return new Response(JSON.stringify(data), { status, headers });
}

export function errorResponse(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
