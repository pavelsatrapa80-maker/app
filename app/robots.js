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
    sitemap: 'https://akcevysocina.cz/sitemap.xml',
  };
}
