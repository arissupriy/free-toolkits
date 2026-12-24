import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { TOOL_LAYOUTS, type ToolLayoutArchetype } from './lib/tool-layout';

// Registry metadata tiap tool. 1 file JSON di src/content/tools/ = 1 halaman alat.
const tools = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/tools' }),
  schema: z.object({
    title: z.string(),
    // Judul <title> SEO bila berbeda dari H1/title kartu (spec ekspansi:
    // title intent-spesifik, H1 ringkas). Kosong = title + brand.
    seoTitle: z.string().optional(),
    description: z.string(),
    category: z.string(),
    // Tipe masukan utama (chip di kategori/mega-indeks) — wajib agar
    // tool baru tidak lupa mengklasifikasikan dirinya.
    input: z.enum(['file', 'teks', 'formulir', 'kamera', 'perangkat', 'simulasi']),
    compiler: z.enum(['tinygo', 'go', 'js', 'hybrid']),
    // Arketipe layout halaman (wave layout per tool 2026-12-24):
    // dipilih dinamis dari registry oleh halaman [slug], diteruskan ke
    // ToolLayout. Kosong = layout standar sampai wave tool itu jalan.
    // Wave 1 menandai 39 tool Editor/Studio dengan 'editor'.
    layout: z.enum(TOOL_LAYOUTS as unknown as [ToolLayoutArchetype, ...ToolLayoutArchetype[]]).optional(),
    wasm: z.string().optional().default(''),
    // Konfigurasi tool gambar generik (Konsep 01). Bila ada, halaman memakai
    // komponen image-generic dan pipeline di src/lib/image-pipeline/.
    image: z.object({
      tool: z.string(),
      engine: z.enum(['js', 'tinygo', 'go']),
      module: z.string().optional(),
      mode: z.enum(['per-file', 'all']).default('per-file'),
      multiple: z.boolean().default(true),
      accept: z.string().default('image/*'),
      outputName: z.string().optional(),
      showBeforeAfter: z.boolean().default(false),
      rgbaInput: z.boolean().default(false),
      fields: z.array(z.object({
        name: z.string(),
        label: z.string(),
        type: z.enum(['select', 'range', 'number', 'checkbox', 'text', 'color']),
        options: z.array(z.string()).optional(),
        min: z.number().optional(),
        max: z.number().optional(),
        step: z.number().optional(),
        def: z.union([z.string(), z.number(), z.boolean()]).optional(),
      })).default([]),
    }).optional(),
    // Konfigurasi tool PDF generik (Kategori 2). Bila ada, halaman memakai
    // komponen PdfTool dan pipeline di src/lib/pdf-pipeline/.
    pdf: z.object({
      action: z.enum(['merge', 'split', 'optimize', 'images-to-pdf', 'rotate-reorder', 'delete-pages', 'pdf-to-images', 'extract-text', 'extract-images', 'watermark', 'page-numbers', 'encrypt', 'decrypt', 'metadata']),
      accept: z.string().default('application/pdf,.pdf'),
      multiple: z.boolean().default(true),
      dropLabel: z.string().optional(),
    }).optional(),
    component: z.string(),
    // Tool unggulan (hero): satu flag registry dipakai prioritas sitemap
    // bertingkat (0.9 vs 0.7) — daftar kurasi, bukan angka tanam.
    hero: z.boolean().default(false),
    keywords: z.array(z.string()).default([]),
    // Delta P-2 ekspansi: tags mengalir ke t.data agar palet SiteNav
    // melihatnya (62 entri lama tag-only). Pencarian memakai union
    // keywords+tags (src/lib/search-terms.ts); tool baru menulis
    // keduanya identik.
    tags: z.array(z.string()).default([]),
    howTo: z.array(z.string()).default([]),
    // Delta P-1 ekspansi: FAQ per tool. Teks yang sama dirender
    // sebagai blok FAQ terlihat + FAQPage JSON-LD (tidak ada FAQ
    // siluman). Kosong = tidak ada schema/blok FAQ.
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    // LAB-1: metadata misi Lab Keamanan (topik/model/level/rujukan).
    lab: z.object({
      topik: z.string(), model: z.string(),
      level: z.enum(['pemula', 'menengah', 'lanjut']),
      prasyarat: z.array(z.string()).default([]),
      rujukan: z.object({ wstg: z.string().optional(), cwe: z.string().optional(),
        top10: z.string().optional(), asvs: z.string().optional(), cve: z.string().optional() }).default({}),
    }).optional(),
  }),
});

export const collections = { tools };
