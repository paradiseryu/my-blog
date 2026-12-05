import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts', deferRender: true }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    category: z.string().default('미분류'),
    tags: z.array(z.string()).default([]),
    description: z.string().default(''),
    notice: z.string().optional(),
    thumbnail: z.string().optional(),
    tistoryId: z.number().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { posts };
