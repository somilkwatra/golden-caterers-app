// pdfmake 0.3.x ships a rewritten browser API compared to older versions:
// the browser bundle (build/pdfmake.js) exposes a ready-to-use singleton with
// createPdf()/addFontContainer(), but it does NOT come with font glyph data
// preloaded into its virtual file system - that lives in build/fonts/Roboto.js
// (a font+vfs container) and must be registered once via addFontContainer().
// Verified empirically: without this call, createPdf(...).getBuffer() throws
// "File 'Roboto-Regular.ttf' not found in virtual file system".
import pdfMake from 'pdfmake/build/pdfmake';
// @ts-expect-error - no bundled type declarations for this specific font container file
import robotoFontContainer from 'pdfmake/build/fonts/Roboto.js';

let fontsRegistered = false;

/**
 * Registers the default Roboto font (glyphs + virtual file system) with the
 * shared pdfMake instance. Safe to call multiple times - only runs once.
 */
export function ensurePdfFontsRegistered(): void {
  if (fontsRegistered) {
    return;
  }
  pdfMake.addFontContainer(robotoFontContainer);
  fontsRegistered = true;
}

export { pdfMake };
