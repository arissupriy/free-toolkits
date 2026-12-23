// Pembangun JSON-LD (schema.org) — semua URL dari SITE, semua teks jujur.
// Tidak ada SearchAction: pencarian situs bersifat client-side.
import { BRAND, MAKER, SITE, canonicalUrl } from './site.ts';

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

export function websiteJsonLd(description?: string, locale: 'id' | 'en' = 'id') {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: BRAND,
      ...(description ? { description } : {}),
      url: locale === 'en' ? `${SITE}/en/` : SITE,
      inLanguage: locale,
      author: { '@type': 'Person', name: MAKER.name, sameAs: [MAKER.github, MAKER.linkedin] },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: BRAND,
      ...(description ? { description } : {}),
      url: SITE,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web browser',
      offers: { '@type': 'Offer', price: '0' },
      inLanguage: locale,
    },
    {
      // Organization = brand situs (audit unggahan 2026-12-23); pendiri
      // Person yang sama dengan /tentang/, sameAs hanya profil publik.
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: BRAND,
      url: SITE,
      logo: canonicalUrl('/apple-touch-icon.png'),
      founder: { '@type': 'Person', name: MAKER.name, sameAs: [MAKER.github, MAKER.linkedin, MAKER.twitter] },
    },
  ];
}

export function softwareApplicationJsonLd(opts: { name: string; description: string; category: string; path: string; locale?: 'id' | 'en' }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: opts.name,
    description: opts.description,
    url: canonicalUrl(opts.path),
    applicationCategory: opts.category,
    operatingSystem: 'Web browser',
    offers: { '@type': 'Offer', price: '0' },
    inLanguage: opts.locale ?? 'id',
  };
}

export function collectionJsonLd(opts: { name: string; description: string; path: string; tools: { name: string; path: string }[]; locale?: 'id' | 'en' }) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: opts.name,
      description: opts.description,
      url: canonicalUrl(opts.path),
      inLanguage: opts.locale ?? 'id',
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

export interface FaqItem { q: string; a: string }

// FAQPage JSON-LD (Delta P-1 ekspansi). Teks persis deklarasi
// registry — blok FAQ terlihat di ToolLayout merender data yang
// sama, tidak ada FAQ siluman. Kosong -> null: tool tanpa FAQ
// tidak mengeluarkan schema FAQ sama sekali.
export function faqJsonLd(faq: FaqItem[] | undefined) {
  if (!faq || faq.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

export function personJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: MAKER.name,
    url: canonicalUrl('/tentang/'),
    sameAs: [MAKER.github, MAKER.linkedin, MAKER.twitter],
  };
}

export function infoPageJsonLd(opts: { name: string; description: string; path: string; type?: string; locale?: 'id' | 'en' }) {
  return [
    {
      '@context': 'https://schema.org',
      '@type': opts.type ?? 'WebPage',
      name: opts.name,
      description: opts.description,
      url: canonicalUrl(opts.path),
      inLanguage: opts.locale ?? 'id',
      isPartOf: { '@type': 'WebSite', name: BRAND, url: SITE },
      author: { '@type': 'Person', name: MAKER.name, sameAs: [MAKER.github, MAKER.linkedin] },
    },
    breadcrumbJsonLd([
      { name: opts.locale === 'en' ? 'Home' : 'Beranda', path: opts.locale === 'en' ? '/en/' : '/' },
      { name: opts.name, path: opts.path },
    ]),
  ];
}
