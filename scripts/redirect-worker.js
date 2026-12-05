// Redirect permanen dari URL lama ke URL baru.
//
// Diterapkan ke Worker script LAMA `fee-toolkits` setelah situs utama pindah
// ke script `free-toolkits` (keputusan pemilik 2026-12-06: brand resmi
// free-toolkits, "fee" adalah typo). Setiap path dipertahankan:
//   fee-toolkits.aristengahan.workers.dev/tools/pdf-merge
//   → free-toolkits.aristengahan.workers.dev/tools/pdf-merge
// Deploy: python3 ~/workspace/custom-connectors/custom.cloudflare-api/bin/deploy-redirect.py
// (PUT script tanpa binding ASSETS — Worker lama jadi murni redirect 301).
const NEW_ORIGIN = 'https://free-toolkits.aristengahan.workers.dev';

export default {
  async fetch(req) {
    const url = new URL(req.url);
    return Response.redirect(NEW_ORIGIN + url.pathname + url.search, 301);
  },
};
