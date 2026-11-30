import { readBoundedFormData, UploadBodyTooLarge } from '@/lib/bounded-form-data';
it('rejects oversized declared bodies before reading', async () => {
  const request = new Request('https://example.test/upload',{method:'POST',body:'small',headers:{'content-length':'999'}});
  await expect(readBoundedFormData(request,10)).rejects.toBeInstanceOf(UploadBodyTooLarge);
});
it('bounds chunked bodies independently of declared length and cancels the stream', async () => {
  const cancel = jest.fn<() => void>();
  const body = new ReadableStream({start(controller){controller.enqueue(new Uint8Array(8));controller.enqueue(new Uint8Array(8));},cancel});
  const request = new Request('https://example.test/upload',{method:'POST',body,duplex:'half',headers:{'content-length':'1'}} as RequestInit);
  await expect(readBoundedFormData(request,10)).rejects.toBeInstanceOf(UploadBodyTooLarge);
  expect(cancel).toHaveBeenCalled();
});
it('parses bounded multipart content', async () => {
  const body = new FormData();body.set('context','article');body.set('file',new Blob(['image']), 'test.png');
  const request = new Request('https://example.test/upload',{method:'POST',body});
  const form = await readBoundedFormData(request,4096);
  expect(form.get('context')).toBe('article');
  expect(await (form.get('file') as File).text()).toBe('image');
});
