import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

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
    compiler: z.enum(['tinygo', 'go', 'js', 'hybrid']),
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
    // Game Nusantara (Kategori 19, fondasi §8.2): keberadaan objek
    // ini penanda "ini game"; 265 entri lama tidak tersentuh.
    // `simpan` menggerakkan klaim privasi kondisional (§8.4).
    // 'cloud-opsional' hanya boleh dipakai sesudah sinkronisasi
    // GAM-3 live — sebelum itu copy-nya akan berbohong.
    game: z.object({
      genre: z.enum(['simulasi', 'tradisional', 'papan', 'kata', 'arcade', 'refleks', 'puzzle']),
      pemain: z.object({ min: z.number().int().min(1), maks: z.number().int().min(1) }),
      durasiMenit: z.tuple([z.number().min(0), z.number().min(0)]),
      simpan: z.enum(['tanpa', 'lokal', 'cloud-opsional']),
      offline: z.boolean().default(true),
      kontrol: z.array(z.enum(['sentuh', 'keyboard', 'mouse', 'gamepad'])).default(['sentuh']),
      // Orientasi panggung (aturan Aris 2026-12-15): splash ->
      // fullscreen + kunci orientasi ini; diputuskan di konsep
      // tiap game dari desain panggungnya.
      orientasi: z.enum(['portrait', 'landscape', 'bebas']).default('bebas'),
    }).optional(),
    component: z.string(),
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
  }),
});

export const collections = { tools };
