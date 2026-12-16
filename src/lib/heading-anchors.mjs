// @ts-check
/**
 * Sätteri hast plugin: Chirpy's heading anchors. Every h2–h5 in rendered markdown gets an
 * `id` and an empty `<a class="heading-anchor" href="#id">`; the `#` glyph itself is drawn
 * by `.heading-anchor::before` in global.css.
 *
 * Why the plugin assigns ids itself: Astro's own heading-ids plugin runs AFTER user hast
 * plugins, so the ids don't exist yet when this one visits. It keeps any id already set,
 * though, and slugs with the same github-slugger, so the `headings` list that `render()`
 * returns (which drives the post's table of contents) still matches these ids exactly.
 *
 * Why the anchor is empty: Astro builds each heading's TOC text from its text content,
 * which would pick up a literal `#`.
 */
import GithubSlugger from 'github-slugger';

/** A factory, so each document gets a fresh slugger — duplicate titles then suffix `-1`. */
export const headingAnchors = () => {
  const slugger = new GithubSlugger();
  return {
    name: 'heading-anchors',
    element: {
      filter: ['h2', 'h3', 'h4', 'h5'],
      /**
       * @param {any} node
       * @param {any} ctx
       */
      visit(node, ctx) {
        const existing = node.properties?.id;
        const id = typeof existing === 'string' ? existing : slugger.slug(ctx.textContent(node));
        if (typeof existing !== 'string') ctx.setProperty(node, 'id', id);
        ctx.appendChild(node, {
          type: 'element',
          tagName: 'a',
          properties: {
            href: `#${id}`,
            className: ['heading-anchor'],
            ariaLabel: 'Link to this section',
          },
          children: [],
        });
      },
    },
  };
};
