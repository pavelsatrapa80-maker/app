'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';
import { Calendar, MapPin, Clock, Euro, ExternalLink, ArrowLeft, Building2, Mail, Phone, Globe } from 'lucide-react';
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
                    {endDate && (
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

              {/* Organizer Info */}
              {(event.organizerName || event.organizerEmail || event.organizerPhone || event.organizerWeb) && (
                <>
                  <Separator />
                  <div>
                    <h3 className="text-lg font-semibold mb-4">Pořadatel</h3>
                    <div className="space-y-3">
                      {event.organizerName && (
                        <div className="flex items-center gap-3">
                          <Building2 className="h-4 w-4 text-gray-500" />
                          <span>{event.organizerName}</span>
                        </div>
                      )}
                      
                      {event.organizerEmail && (
                        <div className="flex items-center gap-3">
                          <Mail className="h-4 w-4 text-gray-500" />
                          <a href={`mailto:${event.organizerEmail}`} className="text-blue-600 hover:underline">
                            {event.organizerEmail}
                          </a>
                        </div>
                      )}
                      
                      {event.organizerPhone && (
                        <div className="flex items-center gap-3">
                          <Phone className="h-4 w-4 text-gray-500" />
                          <a href={`tel:${event.organizerPhone}`} className="text-blue-600 hover:underline">
                            {event.organizerPhone}
                          </a>
                        </div>
                      )}
                      
                      {event.organizerWeb && (
                        <div className="flex items-center gap-3">
                          <Globe className="h-4 w-4 text-gray-500" />
                          <a href={event.organizerWeb} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                            {event.organizerWeb}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Actions */}
              <Separator />
              
              <div className="flex gap-4">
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
              </div>
            </CardContent>
          </Card>

          {/* JSON-LD Structured Data */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'Event',
                name: event.title,
                startDate: event.startAt,
                endDate: event.endAt,
                location: event.venueName ? {
                  '@type': 'Place',
                  name: event.venueName,
                  address: event.address,
                } : undefined,
                description: event.description,
                image: event.imageUrl,
                url: `${process.env.NEXT_PUBLIC_BASE_URL}/akce/${event.slug}`,
                offers: event.price !== null ? {
                  '@type': 'Offer',
                  price: event.price,
                  priceCurrency: event.currency,
                } : undefined,
                organizer: event.organizerName ? {
                  '@type': 'Organization',
                  name: event.organizerName,
                  email: event.organizerEmail,
                  telephone: event.organizerPhone,
                  url: event.organizerWeb,
                } : undefined,
              }),
            }}
          />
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
