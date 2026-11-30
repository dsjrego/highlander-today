import { sanitizeArticleHtml } from '@/lib/sanitize';

it('removes active HTML and unsafe URL schemes while preserving editorial structure', () => {
  const clean = sanitizeArticleHtml('<p>Hello <strong>world</strong></p><script>alert(1)</script><img src="https://example.test/photo.jpg" onerror="alert(1)"><a href="javascript:alert(1)">Bad</a><iframe src="https://example.test"></iframe><svg onload="alert(1)"></svg>');
  expect(clean).toContain('<strong>world</strong>');
  expect(clean).toContain('https://example.test/photo.jpg');
  expect(clean).not.toMatch(/script|onerror|javascript:|iframe|svg|onload/);
});
it('limits inline CSS and isolates external links', () => {
  const clean = sanitizeArticleHtml('<p style="text-align:center;position:fixed;inset:0">Text</p><a href="https://example.test" target="_self">Source</a>');
  expect(clean).toContain('text-align:center');
  expect(clean).not.toContain('position');
  expect(clean).toContain('noopener noreferrer nofollow');
  expect(clean).toContain('target="_blank"');
});
