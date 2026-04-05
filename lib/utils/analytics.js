/**
 * Utility funkce pro detekci informací o návštěvníkovi z browseru
 */

import { ga4Search, ga4FilterUse } from './ga4';

export function getVisitorInfo() {
  if (typeof window === 'undefined') return null;
  
  const ua = navigator.userAgent;
  
  // Detekuj device type
  let deviceType = 'desktop';
  if (/Mobile|Android|iPhone/i.test(ua)) {
    deviceType = 'mobile';
  } else if (/iPad|Tablet/i.test(ua)) {
    deviceType = 'tablet';
  }
  
  // Detekuj browser
  let browser = 'Unknown';
  if (ua.includes('Chrome') && !ua.includes('Edg')) {
    browser = 'Chrome';
  } else if (ua.includes('Safari') && !ua.includes('Chrome')) {
    browser = 'Safari';
  } else if (ua.includes('Firefox')) {
    browser = 'Firefox';
  } else if (ua.includes('Edg')) {
    browser = 'Edge';
  } else if (ua.includes('MSIE') || ua.includes('Trident')) {
    browser = 'Internet Explorer';
  }
  
  // Detekuj OS
  let os = 'Unknown';
  if (ua.includes('Windows')) {
    os = 'Windows';
  } else if (ua.includes('Mac OS X')) {
    os = 'macOS';
  } else if (ua.includes('Linux')) {
    os = 'Linux';
  } else if (ua.includes('Android')) {
    os = 'Android';
  } else if (ua.includes('iOS') || ua.includes('iPhone') || ua.includes('iPad')) {
    os = 'iOS';
  }
  
  // Jazyk
  const language = navigator.language || navigator.userLanguage || 'unknown';
  
  // Screen resolution
  const screenResolution = `${window.screen.width}x${window.screen.height}`;
  
  // Referrer
  const referrer = document.referrer || 'direct';
  
  return {
    deviceType,
    browser,
    os,
    language,
    screenResolution,
    referrer
  };
}

/**
 * Track page view s visitor info
 */
export async function trackPageView(path) {
  try {
    const visitorInfo = getVisitorInfo();
    
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'page_view',
        path,
        visitorInfo
      })
    });
  } catch (error) {
    console.error('Failed to track page view:', error);
  }
}

/**
 * Track event view
 */
export async function trackEventView(eventSlug) {
  try {
    const visitorInfo = getVisitorInfo();
    
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'event_view',
        eventSlug,
        visitorInfo
      })
    });
  } catch (error) {
    console.error('Failed to track event view:', error);
  }
}

/**
 * Track search
 */
export async function trackSearch(searchQuery) {
  try {
    const visitorInfo = getVisitorInfo();
    
    // Send to own analytics
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'search',
        searchQuery,
        visitorInfo
      })
    });
    
    // Send to GA4
    ga4Search(searchQuery);
  } catch (error) {
    console.error('Failed to track search:', error);
  }
}

/**
 * Track filter use
 */
export async function trackFilterUse(filterType, filterValue) {
  try {
    const visitorInfo = getVisitorInfo();
    
    // Send to own analytics
    await fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'filter_use',
        filterType,
        filterValue,
        visitorInfo
      })
    });
    
    // Send to GA4
    ga4FilterUse(filterType, filterValue);
  } catch (error) {
    console.error('Failed to track filter use:', error);
  }
}
