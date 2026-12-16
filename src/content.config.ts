import { defineCollection, type SchemaContext } from 'astro:content';
import { glob } from 'astro/loaders';
// NOTE: import Zod from 'astro/zod', never the standalone 'zod' package — Astro bundles
// its own (Zod 4) and mixing the two produces confusing schema-validation errors.
import { z } from 'astro/zod';

/** Shared by every collection so unfinished entries can sit in the repo safely. */
const draftable = {
  draft: z.boolean().default(false),
};

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        /** One or two sentences. Used on cards and as the meta description fallback. */
        summary: z.string(),
        /** Longer project description rendered on the project page. */
        description: z.string().optional(),
        /** Second text block on the project page. */
        description2: z.string().optional(),
        role: z.string(),
        stack: z.array(z.string()).default([]),
        year: z.number().int(),
        /** Relative path to an image in src/assets — processed and optimized at build. */
        cover: image().optional(),
        coverAlt: z.string().optional(),
        // Zod 4 style: top-level z.url(), not the deprecated z.string().url().
        repo: z.url().optional(),
        live: z.url().optional(),
        /** Gallery images shown in the slideshow at the bottom of the project page. */
        gallery: z.array(z.object({ src: image(), alt: z.string() })).default([]),
        /** Optional external link shown as a pill button at the bottom of the show card. */
        link: z.url().optional(),
        /** Text for that link on the projects page, e.g. "Play on Steam". */
        linkLabel: z.string().optional(),
        /** Lower sorts first on the index; ties fall back to year descending. */
        order: z.number().default(0),
        ...draftable,
      })
      // A cover image with no alt text is an accessibility bug that is easy to ship and
      // hard to notice, so make the schema reject it at build time instead.
      .refine((data) => !data.cover || !!data.coverAlt, {
        message: 'coverAlt is required whenever cover is set',
        path: ['coverAlt'],
      }),
});

/**
 * Devlog and research entries share one shape: dated markdown articles. They are two
 * collections rather than one with a `kind` field so each section owns its own folder
 * and URL space (`/devlog/…`, `/research/…`).
 */
const article = ({ image }: SchemaContext) =>
  z
    .object({
      title: z.string(),
      /**
       * The post's URL: `/devlog/<slug>`. Astro's glob loader uses a frontmatter `slug`
       * as the entry id in place of the file path, so folders and filenames never reach
       * the URL and a file can be moved or renamed without breaking links. Required so
       * that is always true; one path segment, lowercase words joined by hyphens.
       */
      slug: z
        .string()
        .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase words joined by hyphens'),
      /** One or two sentences. Shown in the list and used as the meta description. */
      summary: z.string(),
      /** Accepts a YAML date (`2026-11-15`) or an ISO string. */
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      tags: z.array(z.string()).default([]),
      /** Preview image on the list card. Relative path into src/assets. */
      cover: image().optional(),
      coverAlt: z.string().optional(),
      /** Research: shown as `Type: …` under the write-up, e.g. "Seminar Paper". */
      type: z.string().optional(),
      /**
       * Research: trailing links such as the paper or slides. `href` is a plain string so
       * it can point at a file in `public/` (`/research/foo/paper.pdf`) as well as a URL.
       */
      links: z.array(z.object({ label: z.string(), href: z.string() })).default([]),
      ...draftable,
    })
    // Same rule as projects: a cover without alt text fails the build.
    .refine((data) => !data.cover || !!data.coverAlt, {
      message: 'coverAlt is required whenever cover is set',
      path: ['coverAlt'],
    });

const devlog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/devlog' }),
  schema: article,
});

const research = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/research' }),
  schema: article,
});

export const collections = { projects, devlog, research };
