/**
 * Address for a website link typed by a seller. "www.brand.com" opens
 * https://www.brand.com; anything that is not a web address returns ''.
 */
export const toWebLink = (value) => {
  const text = String(value ?? '').trim();
  if (!text || /\s/.test(text)) return '';
  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text);
  try {
    const url = new window.URL(hasScheme ? text : `https://${text}`);
    if (!['http:', 'https:'].includes(url.protocol)) return '';
    if (!/\.[a-z]{2,}$/i.test(url.hostname)) return '';
    return url.href;
  } catch {
    return '';
  }
};
