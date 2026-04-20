export default async function sitemap() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://akcevysocina.cz';
  
  // Fetch cities from API
  let cities = [];
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/cities`, {
      cache: 'no-store'
    });
    if (response.ok) {
      cities = await response.json();
    }
  } catch (error) {
    console.error('Error fetching cities for sitemap:', error);
  }
  
  // Fetch recent events
  let events = [];
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/events/upcoming?limit=500`, {
      cache: 'no-store'
    });
    if (response.ok) {
      events = await response.json();
    }
  } catch (error) {
    console.error('Error fetching events for sitemap:', error);
  }
  
  // Static pages
  const staticPages = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
  ];
  
  // City pages (future feature)
  const cityPages = cities.slice(0, 10).map((city) => ({
    url: `${baseUrl}?cities=${encodeURIComponent(city.city)}`,
    lastModified: new Date(),
    changeFrequency: 'daily',
    priority: 0.8,
  }));
  
  // Event detail pages
  const eventPages = events.map((event) => ({
    url: `${baseUrl}/akce/${event.slug}`,
    lastModified: event.updatedAt || event.createdAt || new Date(),
    changeFrequency: 'weekly',
    priority: 0.7,
  }));
  
  return [...staticPages, ...cityPages, ...eventPages];
}
