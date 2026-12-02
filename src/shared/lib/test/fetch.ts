import { vi } from 'vitest';

const encoder = new TextEncoder();

/** A response whose body arrives in the given chunks (text or bytes), like a real network stream. */
export function streamedResponse(
  chunks: (string | Uint8Array)[],
  { status = 200, contentType = 'image/webp', withLength = true } = {},
) {
  const bytes = chunks.map((chunk) => (typeof chunk === 'string' ? encoder.encode(chunk) : chunk));
  const length = bytes.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const headers = new Headers({ 'content-type': contentType });
  if (withLength) headers.set('content-length', String(length));

  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        bytes.forEach((chunk) => {
          controller.enqueue(chunk);
        });
        controller.close();
      },
    }),
    { status, headers },
  );
}

const toUrl = (input: RequestInfo | URL) =>
  input instanceof Request ? input.url : input.toString();

/** Replaces global fetch with a mock answering by URL. */
export function mockFetch(
  respond: (url: string, init?: RequestInit) => Response | Promise<Response>,
) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(respond(toUrl(input), init)),
  );
  vi.stubGlobal('fetch', fetchMock);

  return Object.assign(fetchMock, {
    /** URLs requested so far, in order. */
    requestedUrls: () => fetchMock.mock.calls.map(([input]) => toUrl(input)),
  });
}
