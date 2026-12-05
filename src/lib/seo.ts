// Pembangun JSON-LD (schema.org) — semua URL dari SITE, semua teks jujur.
// Tidak ada SearchAction: pencarian situs bersifat client-side.
import { BRAND, SITE, canonicalUrl } from './site';

export interface Crumb { name: string; path: string }

export function breadcrumbJsonLd(items: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: canonicalUrl(c.path),
    })),
  };
}

export function websiteJsonLd() {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: BRAND,
      url: SITE,
      inLanguage: 'id',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: BRAND,
      url: SITE,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web browser',
      offers: { '@type': 'Offer', price: '0' },
      inLanguage: 'id',
    },
  ];
}

export function softwareApplicationJsonLd(opts: { name: string; description: string; category: string; path: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: opts.name,
    description: opts.description,
    url: canonicalUrl(opts.path),
    applicationCategory: opts.category,
    operatingSystem: 'Web browser',
    offers: { '@type': 'Offer', price: '0' },
    inLanguage: 'id',
  };
}

export function collectionJsonLd(opts: { name: string; description: string; path: string; tools: { name: string; path: string }[] }) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: opts.name,
      description: opts.description,
      url: canonicalUrl(opts.path),
      inLanguage: 'id',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: opts.name,
      itemListElement: opts.tools.map((t, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: t.name,
        url: canonicalUrl(t.path),
      })),
    },
  ];
}
