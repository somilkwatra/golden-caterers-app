/**
 * Fetches an app asset (e.g. the logo) and converts it to a base64 data URL
 * so it can be embedded directly into a pdfmake docDefinition. Results are
 * cached per URL so repeated PDF generations don't re-fetch the same file.
 */
const dataUrlCache = new Map<string, Promise<string>>();

export function loadImageAsDataUrl(url: string): Promise<string> {
  let cached = dataUrlCache.get(url);
  if (!cached) {
    cached = fetch(url)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load asset "${url}": ${res.status} ${res.statusText}`);
        }
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error ?? new Error('Failed to read asset as data URL'));
            reader.readAsDataURL(blob);
          })
      );
    dataUrlCache.set(url, cached);
  }
  return cached;
}
