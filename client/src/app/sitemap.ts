import type { MetadataRoute } from 'next';

const ROUTES = [
  '',
  '/menu',
  '/compose/the-tiramisu-pour',
  '/compose/pistachio-matcha',
  '/compose/almond-croissant',
  '/compose/croissant-sandwich',
  '/compose/cappuccino',
  '/composer-lab',
  '/styleguide',
  '/reservations',
  '/about',
  '/contact',
  '/gallery',
  '/faq',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
  const now = new Date();
  return ROUTES.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === '' || route === '/menu' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : route.startsWith('/compose') ? 0.9 : 0.7,
  }));
}
