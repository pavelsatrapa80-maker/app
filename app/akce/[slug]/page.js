'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';
import { Calendar, MapPin, Clock, Euro, ExternalLink, ArrowLeft, Building2, Mail, Phone, Globe, Share2, Link } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const CATEGORY_COLORS = {
  'hudba': '#3B8BD4',
  'sport': '#1D9E75',
  'kultura': '#7F77DD',
  'divadlo': '#D85A30',
  'vzdělání': '#BA7517',
  'pro-deti': '#D4537E',
  'komunita': '#639922',
  'gastro': '#888780',
  'ostatní': '#5F5E5A',
};

export default function EventDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showShareMenu, setShowShareMenu] = useState(false);

  // HYBRID JSON-LD generátor - teaser přístup (omezené info pro Anti Zero-Click)
  const generateJsonLdSchema = (eventData) => {
    // Odstranit existující JSON-LD pokud existuje
    const existingScript = document.querySelector('script[type="application/ld+json"]');
    if (existingScript) {
      existingScript.remove();
    }
    
    // Formátovat datum do ISO 8601 s českým časovým pásmem
    const startDate = new Date(eventData.startAt);
    const endDate = eventData.endAt ? new Date(eventData.endAt) : null;
    
    // Určit časové pásmo (+01:00 zimní čas, +02:00 letní čas)
    const getTimezoneOffset = (date) => {
      const month = date.getMonth();
      // Duben-Září = letní čas (+02:00), Říjen-Březen = zimní čas (+01:00)
      return (month >= 3 && month <= 8) ? '+02:00' : '+01:00';
    };
    
    const formatDateISO = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      const offset = getTimezoneOffset(date);
      
      return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${offset}`;
    };
    
    // Určit kategorii akce pro auto-cenu
    const isFreeEvent = eventData.category === 'pro-deti' || 
                        eventData.title.toLowerCase().includes('charitativní') ||
                        eventData.title.toLowerCase().includes('dětský');
    
    // TEASER description - NE plný obsah! Láká k prokliku
    const teaserDescription = `Zúčastněte se akce ${eventData.title} v městě ${eventData.city}. ` +
      `${eventData.venueName ? `Místo konání: ${eventData.venueName}. ` : ''}` +
      `Kompletní program, harmonogram a detaily akce najdete na Akce Vysočina.`;
    
    // Určit obrázek - použít event image nebo placeholder
    const imageUrl = eventData.imageUrl || 'https://akcevysocina.cz/og-image.png';
    
    const schema = {
      "@context": "https://schema.org",
      "@type": "Event",
      "name": eventData.title,
      "startDate": formatDateISO(startDate),
      "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
      "eventStatus": "https://schema.org/EventScheduled",
      "location": {
        "@type": "Place",
        "name": eventData.venueName || eventData.city,
        "address": {
          "@type": "PostalAddress",
          "addressLocality": eventData.city,
          "addressRegion": "Vysočina",
          "addressCountry": "CZ"
        }
      },
      "image": [imageUrl],
      "description": teaserDescription,
      "offers": {
        "@type": "Offer",
        "url": typeof window !== 'undefined' ? window.location.href : `https://akcevysocina.cz/akce/${eventData.slug}`,
        "price": isFreeEvent ? "0" : "N/A",
        "priceCurrency": "CZK",
        "availability": "https://schema.org/InStock"
      }
    };
    
    // Přidat endDate pouze pokud existuje a je validní
    if (endDate && endDate.getTime() !== startDate.getTime()) {
      schema.endDate = formatDateISO(endDate);
    }
    
    // Přidat organizer pokud je dostupný
    if (eventData.organizerName) {
      schema.organizer = {
        "@type": "Organization",
        "name": eventData.organizerName
      };
      // Přidat volitelné organizer fieldy
      if (eventData.organizerWeb) {
        schema.organizer.url = eventData.organizerWeb;
      }
      if (eventData.organizerEmail) {
        schema.organizer.email = eventData.organizerEmail;
      }
      if (eventData.organizerPhone) {
        schema.organizer.telephone = eventData.organizerPhone;
      }
    }
    
    // Přidat PSČ do adresy pokud je dostupné (odhadnout podle města)
    const postalCodes = {
      'Havlíčkův Brod': '580 01',
      'Jihlava': '586 01',
      'Třebíč': '674 01',
      'Žďár nad Sázavou': '591 01',
      'Pelhřimov': '393 01',
      'Chotěboř': '583 01',
      'Humpolec': '396 01',
      'Světlá nad Sázavou': '582 91',
      'Pacov': '395 01',
      'Telč': '588 56'
    };
    
    if (postalCodes[eventData.city]) {
      schema.location.address.postalCode = postalCodes[eventData.city];
    }
    
    // Vytvořit a vložit script tag
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.text = JSON.stringify(schema, null, 2);
    document.head.appendChild(script);
    
    console.log('✅ JSON-LD Schema vygenerováno (HYBRID režim - teaser)', schema);
  };

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const response = await fetch(`/api/events/${params.slug}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            setError('Akce nebyla nalezena');
          } else {
            setError('Chyba při načítání akce');
          }
          return;
        }
        
        const data = await response.json();
        setEvent(data);
        
        // Nastavit meta tags pro SEO
        if (data) {
          document.title = `${data.title} - ${data.city} | Akce Vysočina`;
          
          // Meta description - teaser formát
          const metaDesc = document.querySelector('meta[name="description"]');
          const description = `${data.title} v ${data.city} → Zjistit čas konání, místo a vstupenky`;
          if (metaDesc) {
            metaDesc.setAttribute('content', description);
          } else {
            const meta = document.createElement('meta');
            meta.name = 'description';
            meta.content = description;
            document.head.appendChild(meta);
          }
          
          // Open Graph tags
          const setOgTag = (property, content) => {
            let tag = document.querySelector(`meta[property="${property}"]`);
            if (!tag) {
              tag = document.createElement('meta');
              tag.setAttribute('property', property);
              document.head.appendChild(tag);
            }
            tag.setAttribute('content', content);
          };
          
          setOgTag('og:title', `${data.title} - ${data.city}`);
          setOgTag('og:description', description);
          setOgTag('og:type', 'event');
          setOgTag('og:url', typeof window !== 'undefined' ? window.location.href : '');
          if (data.imageUrl) {
            setOgTag('og:image', data.imageUrl);
          }
          
          // HYBRID JSON-LD: Implementováno pro testovací akce
          // Aktivní pro: "DĚTSKÝ SPORTOVNÍ DEN" a "U13 Liga žákyň"
          const titleUpper = data.title.toUpperCase();
          if (
            titleUpper.includes('DĚTSKÝ SPORTOVNÍ DEN') ||
            titleUpper.includes('U13 LIGA') ||
            titleUpper.includes('ŽÁKYŇ')
          ) {
            generateJsonLdSchema(data);
          }
        }
      } catch (err) {
        setError('Chyba při načítání akce');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (params.slug) {
      fetchEvent();
    }
  }, [params.slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-gray-600">Načítání...</div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Akce nenalezena</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push('/')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Zpět na přehled
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const startDate = new Date(event.startAt);
  const endDate = event.endAt ? new Date(event.endAt) : null;
  
  // Funkce pro kontrolu, zda zobrazit čas konce
  const shouldShowEndTime = () => {
    if (!endDate) return false;
    
    // Nezobrazovat pokud je end čas 23:59 (automaticky generovaný)
    if (endDate.getHours() === 23 && endDate.getMinutes() === 59) return false;
    
    // Nezobrazovat pokud je stejný jako start
    if (startDate.getTime() === endDate.getTime()) return false;
    
    return true;
  };

  // Funkce pro sdílení
  const handleShare = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareData = {
      title: event.title,
      text: `${event.title} - ${format(startDate, 'd. MMMM yyyy', { locale: cs })}`,
      url: shareUrl
    };

    try {
      // MOBIL: Web Share API
      if (navigator.share && navigator.userAgent.match(/iPhone|iPad|Android/i)) {
        await navigator.share(shareData);
        
        // GA4 Tracking
        if (typeof window.gtag !== 'undefined') {
          window.gtag('event', 'share', {
            method: 'Web Share API',
            content_type: 'event',
            item_id: event.slug,
            event_name: event.title,
            event_category: event.category,
            event_city: event.city
          });
        }
      } else {
        // DESKTOP: Zobraz menu
        setShowShareMenu(!showShareMenu);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Chyba při sdílení:', err);
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      alert('Odkaz zkopírován do schránky!');
      
      // GA4 Tracking
      if (typeof window.gtag !== 'undefined') {
        window.gtag('event', 'share', {
          method: 'Copy link',
          content_type: 'event',
          item_id: event.slug,
          event_name: event.title,
          event_category: event.category,
          event_city: event.city
        });
      }
      
      setShowShareMenu(false);
    } catch (err) {
      console.error('Chyba při kopírování:', err);
    }
  };

  const handleGoogleCalendar = () => {
    const formatDate = (date) => date.toISOString().replace(/-|:|\.\d+/g, '');
    
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(event.title)}&dates=${formatDate(startDate)}/${formatDate(endDate || startDate)}&details=${encodeURIComponent(event.description || '')}&location=${encodeURIComponent(event.venueName || '')}`;
    
    window.open(url, '_blank');
    
    // GA4 Tracking
    if (typeof window.gtag !== 'undefined') {
      window.gtag('event', 'add_to_calendar', {
        method: 'google',
        content_type: 'event',
        item_id: event.slug,
        event_name: event.title,
        event_category: event.category,
        event_city: event.city
      });
    }
    
    setShowShareMenu(false);
  };

  const handleDownloadICS = () => {
    window.location.href = `/api/events/${event.slug}/ics`;
    
    // GA4 Tracking
    if (typeof window.gtag !== 'undefined') {
      window.gtag('event', 'add_to_calendar', {
        method: 'ics',
        content_type: 'event',
        item_id: event.slug,
        event_name: event.title,
        event_category: event.category,
        event_city: event.city
      });
    }
    
    setShowShareMenu(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => router.push('/')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Zpět
            </Button>
            <div className="flex items-center gap-3">
              <Calendar className="h-6 w-6 text-blue-600" />
              <div>
                <h1 className="text-xl font-bold text-gray-900">Akce Vysočina</h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <Card>
            {/* Hero Image */}
            {event.imageUrl && (
              <div className="w-full h-96 overflow-hidden rounded-t-lg">
                <img
                  src={event.imageUrl}
                  alt={event.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <CardTitle className="text-3xl mb-4">{event.title}</CardTitle>
                  
                  <div className="flex flex-wrap gap-2 mb-4">
                    <Badge style={{ backgroundColor: CATEGORY_COLORS[event.category] }}>
                      {event.category}
                    </Badge>
                    
                    {event.price === 0 && (
                      <Badge variant="outline" className="border-green-500 text-green-700">
                        Zdarma
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              {/* Key Info */}
              <div className="grid md:grid-cols-2 gap-4 mt-6">
                <div className="flex items-start gap-3">
                  <Clock className="h-5 w-5 text-gray-500 mt-0.5" />
                  <div>
                    <div className="font-medium">
                      {event.isAllDay ? (
                        'Celodenní akce'
                      ) : (
                        format(startDate, 'd. MMMM yyyy HH:mm', { locale: cs })
                      )}
                    </div>
                    {shouldShowEndTime() && (
                      <div className="text-sm text-gray-600">
                        do {format(endDate, 'd. MMMM yyyy HH:mm', { locale: cs })}
                      </div>
                    )}
                  </div>
                </div>

                {event.venueName && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-gray-500 mt-0.5" />
                    <div>
                      <div className="font-medium">{event.venueName}</div>
                      {event.address && (
                        <div className="text-sm text-gray-600">{event.address}</div>
                      )}
                      {event.city && (
                        <div className="text-sm text-gray-500 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {event.city}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {event.price !== null && event.price > 0 && (
                  <div className="flex items-start gap-3">
                    <Euro className="h-5 w-5 text-gray-500 mt-0.5" />
                    <div>
                      <div className="font-medium">
                        {event.price} {event.currency}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-6">
              <Separator />

              {/* Description */}
              {event.description && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">Popis akce</h3>
                  <p className="text-gray-700 whitespace-pre-wrap">{event.description}</p>
                </div>
              )}

              {/* Actions */}
              <Separator />
              
              <div className="flex flex-wrap gap-4">
                {event.ticketUrl && (
                  <Button size="lg" asChild>
                    <a href={event.ticketUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Koupit vstupenku
                    </a>
                  </Button>
                )}
                
                {event.sourceUrl && (
                  <Button variant="outline" size="lg" asChild>
                    <a href={event.sourceUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Více informací
                    </a>
                  </Button>
                )}

                {/* SDÍLENÍ - JEDNO TLAČÍTKO */}
                <div className="relative">
                  <Button variant="outline" size="lg" onClick={handleShare}>
                    <Share2 className="h-4 w-4 mr-2" />
                    Sdílet
                  </Button>
                  
                  {/* Dropdown menu - pouze na desktopu */}
                  {showShareMenu && (
                    <>
                      {/* Overlay pro zavření při kliknutí mimo */}
                      <div 
                        className="fixed inset-0 z-10" 
                        onClick={() => setShowShareMenu(false)}
                      />
                      
                      {/* Menu */}
                      <div className="absolute top-full mt-2 left-0 bg-white border rounded-lg shadow-lg py-2 z-20 min-w-[240px]">
                        <button
                          onClick={handleCopyLink}
                          className="w-full text-left px-4 py-2.5 hover:bg-gray-100 flex items-center gap-3"
                        >
                          <Link className="h-4 w-4 text-gray-600" />
                          <span>Zkopírovat odkaz</span>
                        </button>
                        
                        <button
                          onClick={handleGoogleCalendar}
                          className="w-full text-left px-4 py-2.5 hover:bg-gray-100 flex items-center gap-3"
                        >
                          <Calendar className="h-4 w-4 text-gray-600" />
                          <span>Přidat do Google Calendar</span>
                        </button>
                        
                        <button
                          onClick={handleDownloadICS}
                          className="w-full text-left px-4 py-2.5 hover:bg-gray-100 flex items-center gap-3"
                        >
                          <Calendar className="h-4 w-4 text-gray-600" />
                          <span>Stáhnout do kalendáře (.ics)</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* JSON-LD Structured Data - Hybrid přístup: generováno dynamicky v useEffect */}
          {/* Pro specifické akce (testovací režim) - viz generateJsonLdSchema() */}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white mt-16 py-8">
        <div className="container mx-auto px-4 text-center">
          <p className="text-gray-400">
            © 2026 Akce Vysočina | Pilot: Havlíčkův Brod
          </p>
        </div>
      </footer>
    </div>
  );
}
