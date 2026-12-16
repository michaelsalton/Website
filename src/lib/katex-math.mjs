// @ts-check
/**
 * Sätteri mdast plugin: renders `$…$` and `$$…$$` with KaTeX at build time, so posts ship
 * typeset HTML and no math JS. Needs `features: { math: true }` on the processor, which
 * makes Sätteri parse them into `inlineMath` and `math` nodes.
 *
 * Why mdast and not hast: Astro runs Shiki before any user hast plugin, and by then a
 * display block is a `<pre><code>` that Shiki has already turned into a plaintext code
 * panel. Swapping the nodes for raw HTML here means Shiki never sees them.
 *
 * KaTeX's stylesheet and fonts are imported by ArticleLayout, the only place markdown
 * with math is rendered.
 */
import katex from 'katex';

/**
 * @param {string} tex
 * @param {boolean} displayMode
 */
const html = (tex, displayMode) =>
  katex.renderToString(tex.trim(), { displayMode, throwOnError: false, output: 'html' });

export const katexMath = {
  name: 'katex-math',
  /**
   * @param {any} node
   * @param {any} ctx
   */
  math(node, ctx) {
    ctx.replaceNode(node, { type: 'html', value: html(node.value, true) });
  },
  /**
   * @param {any} node
   * @param {any} ctx
   */
  inlineMath(node, ctx) {
    ctx.replaceNode(node, { type: 'html', value: html(node.value, false) });
  },
};
