// @ts-check
/**
 * Sätteri hast plugin: keeps a markdown image in its own format at full resolution.
 *
 * Astro hands every local markdown `![]()` image to `getImage()`, which re-encodes it as
 * WebP by default. A render posted on a devlog should download as the file it was saved
 * as, so this sets `format` to the source's own extension. Astro's image-marker plugin
 * runs after user hast plugins and forwards an `<img>`'s properties to `getImage()`, which
 * is how the value gets through. No width is set, so nothing is resized; a PNG stays a
 * lossless PNG.
 *
 * Remote URLs and anything that isn't a raster format Astro can write are left alone.
 */

/** Source extension → the format name `getImage()` expects. */
const FORMATS = /** @type {Record<string, string>} */ ({
  png: 'png',
  jpg: 'jpg',
  jpeg: 'jpg',
  webp: 'webp',
  avif: 'avif',
});

export const keepImageFormat = {
  name: 'keep-image-format',
  element: {
    filter: ['img'],
    /**
     * @param {any} node
     * @param {any} ctx
     */
    visit(node, ctx) {
      const src = node.properties?.src;
      if (typeof src !== 'string' || /^[a-z]+:\/\//i.test(src)) return;
      const ext = src.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
      const format = FORMATS[ext];
      if (format) ctx.setProperty(node, 'format', format);
    },
  },
};
