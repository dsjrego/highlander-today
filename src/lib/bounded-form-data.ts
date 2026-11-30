export class UploadBodyTooLarge extends Error {}

/** Bound the stream before multipart parsing, including chunked requests whose
 * Content-Length is absent or dishonest. File-level limits still apply later. */
export async function readBoundedFormData(request: Request, maxBytes: number): Promise<FormData> {
  const declared = request.headers.get('content-length');
  if (declared && Number(declared) > maxBytes) throw new UploadBodyTooLarge();
  if (!request.body) return new FormData();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new UploadBodyTooLarge();
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = Buffer.concat(chunks);
  return new Request(request.url, { method:'POST', headers: { 'content-type': request.headers.get('content-type') || '' }, body }).formData();
}
