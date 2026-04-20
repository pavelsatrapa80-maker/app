export default function robots() {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/admin/', '/api/track'],
      },
      {
        userAgent: 'Googlebot',
        allow: '/',
        disallow: ['/api/admin/', '/api/track'],
      },
      {
        userAgent: 'SeznamBot',
        allow: '/',
        disallow: ['/api/admin/', '/api/track'],
      },
    ],
    sitemap: `${process.env.NEXT_PUBLIC_BASE_URL || 'https://akcevysocina.cz'}/sitemap.xml`,
  };
}
