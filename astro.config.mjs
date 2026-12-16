// @ts-check
import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, fontProviders } from 'astro/config';
import { headingAnchors } from './src/lib/heading-anchors.mjs';
import { katexMath } from './src/lib/katex-math.mjs';
import { keepImageFormat } from './src/lib/keep-image-format.mjs';

// https://astro.build/config
export default defineConfig({
  // TODO: replace with the real domain once purchased. Required for @astrojs/sitemap
  // and the RSS feed to emit absolute URLs — a wrong value here silently ships bad
  // canonical tags and an unusable sitemap, so update this before the first deploy.
  site: 'https://example.com',

  // Default 'static'. The Vercel adapter is here so a single route can later opt into
  // on-demand rendering (`export const prerender = false`) — e.g. the contact form —
  // without converting the whole site to SSR.
  adapter: vercel(),

  // /styles is the internal design reference and is marked noindex — listing it in the
  // sitemap would tell crawlers to fetch a page we've asked them not to index.
  integrations: [mdx(), sitemap({ filter: (page) => !/\/styles\/?$/.test(page) })],

  // Self-hosted, subset, and metrics-matched automatically: no layout shift, no
  // third-party request to fonts.googleapis.com.
  //
  // The Jekyll Chirpy pairing: Source Sans (body) and Lato (headings). Code uses the
  // system monospace stack, as Chirpy does, so no third family is loaded.
  //
  // Deliberately no `preload`. Each entry below expands to one file per weight/style
  // combination, so preloading would fire every font request during first paint.
  // Browsers fetch only the faces text actually uses, and Astro's generated fallback
  // metrics hold the layout steady until they arrive, so on-demand wins here.
  fonts: [
    {
      // Body face. Source Sans 3 is the current release of Chirpy's "Source Sans Pro".
      // 500 for `font-medium` (buttons), 600 for the sidebar nav and panel headings, 900
      // for the sidebar site title (the `title` role), as Chirpy sets it.
      provider: fontProviders.fontsource(),
      name: 'Source Sans 3',
      cssVariable: '--font-source-sans',
      weights: [400, 500, 600, 700, 900],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    {
      // Heading face, bound to h1–h6 in global.css. Chirpy sets headings at 400; 700 is
      // for the display role and the sidebar site title.
      provider: fontProviders.fontsource(),
      name: 'Lato',
      cssVariable: '--font-lato',
      weights: [400, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['ui-sans-serif', 'system-ui', 'sans-serif'],
    },
  ],

  markdown: {
    // Sätteri is Astro 7's default processor; it is named here only to add Chirpy's
    // `#` anchors to every h2–h5 (see src/lib/heading-anchors.mjs), and to turn on
    // `$…$` / `$$…$$` math, typeset by KaTeX at build time (src/lib/katex-math.mjs).
    processor: satteri({
      features: { math: true },
      mdastPlugins: [katexMath],
      hastPlugins: [headingAnchors, keepImageFormat],
    }),

    // One Shiki theme, because the site has one theme. `github-dark` is the nearest
    // bundled match for Chirpy's dark code highlighting and is bundled with the Shiki that Astro ships.
    //
    // TRAP: `themes` beats `theme` whenever it is non-empty — see the
    // `Object.values(themes).length ? { themes } : { theme }` line in
    // @astrojs/internal-helpers/dist/shiki.js. Adding `theme:` *alongside* a `themes:`
    // key changes nothing and emits no warning, so the key has to be removed rather
    // than overridden.
    //
    // With a single theme Shiki writes literal hex as inline styles instead of CSS
    // variables, so the panel background is re-grounded via `.astro-code` in
    // src/styles/global.css.
    shikiConfig: {
      theme: 'github-dark',
      wrap: true,
    },
  },

  vite: {
    // Tailwind v4 ships as a Vite plugin. Do NOT add @astrojs/tailwind — deprecated for v4.
    plugins: [tailwindcss()],
  },
});
