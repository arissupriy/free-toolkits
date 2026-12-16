// Endpoint statis katalog pencarian (gelombang 2): satu berkas eksternal
// ter-cache menggantikan JSON inline 181 KiB di setiap halaman.
// Cache-Control diatur di public/_headers (/katalog.json).
import { getCollection } from 'astro:content';
import { buildCatalog } from '../lib/catalog';

export const prerender = true;

export async function GET() {
  const tools = await getCollection('tools');
  return new Response(JSON.stringify(buildCatalog(tools)), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
