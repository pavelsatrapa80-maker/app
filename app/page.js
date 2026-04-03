'use client';

import { useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import csLocale from '@fullcalendar/core/locales/cs';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';
import { Calendar, Search, MapPin, Clock, Euro, ExternalLink, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const CATEGORIES = [
  { value: 'vše', label: 'Vše', color: 'bg-gray-500' },
  { value: 'hudba', label: 'Hudba', color: 'bg-blue-500' },
  { value: 'sport', label: 'Sport', color: 'bg-green-500' },
  { value: 'kultura', label: 'Kultura', color: 'bg-purple-500' },
  { value: 'divadlo', label: 'Divadlo', color: 'bg-orange-500' },
  { value: 'vzdělání', label: 'Vzdělání', color: 'bg-yellow-500' },
  { value: 'pro-deti', label: 'Pro děti', color: 'bg-pink-500' },
  { value: 'gastro', label: 'Gastro', color: 'bg-gray-600' },
  { value: 'plesy', label: 'Plesy', color: 'bg-red-500' },
  { value: 'zabava', label: 'Zábava', color: 'bg-amber-500' },
  { value: 'ostatní', label: 'Ostatní', color: 'bg-gray-500' },
];

const CATEGORY_COLORS = {
  'hudba': '#3B8BD4',
  'sport': '#1D9E75',
  'kultura': '#7F77DD',
  'divadlo': '#D85A30',
  'vzdělání': '#BA7517',
  'pro-deti': '#D4537E',
  'komunita': '#639922',
  'gastro': '#888780',
  'plesy': '#E63946',
  'zabava': '#F77F00',
  'ostatní': '#5F5E5A',
};

export default function HomePage() {
  const [events, setEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedCity, setSelectedCity] = useState('vše');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [cities, setCities] = useState([]);

  // Načíst akce
  const fetchEvents = async (categories = [], city = 'vše') => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (categories.length > 0) {
        params.append('category', categories.join(','));
      }
      
      if (city !== 'vše') {
        params.append('city', city);
      }
      
      const response = await fetch(`/api/events?${params.toString()}`);
      const data = await response.json();
      setEvents(data);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  // Načíst nadcházející akce
  const fetchUpcomingEvents = async (categories = [], city = 'vše') => {
    try {
      const params = new URLSearchParams();
      params.append('limit', '6');
      
      if (categories.length > 0) {
        params.append('category', categories.join(','));
      }
      
      if (city !== 'vše') {
        params.append('city', city);
      }
      
      const response = await fetch(`/api/events/upcoming?${params.toString()}`);
      const data = await response.json();
      setUpcomingEvents(data);
    } catch (error) {
      console.error('Error fetching upcoming events:', error);
    }
  };

  // Načíst města
  const fetchCities = async () => {
    try {
      const response = await fetch('/api/cities');
      const data = await response.json();
      setCities(data);
    } catch (error) {
      console.error('Error fetching cities:', error);
    }
  };

  // Vyhledávání
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      setIsSearching(true);
      const response = await fetch(`/api/search?q=${encodeURIComponent(searchQuery)}`);
      const data = await response.json();
      setSearchResults(data);
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // Toggle kategorie
  const toggleCategory = (categoryValue) => {
    setSelectedCategories(prev => {
      if (prev.includes(categoryValue)) {
        return prev.filter(c => c !== categoryValue);
      } else {
        return [...prev, categoryValue];
      }
    });
  };

  useEffect(() => {
    fetchEvents(selectedCategories, selectedCity);
    fetchUpcomingEvents(selectedCategories, selectedCity);
    fetchCities();
  }, [selectedCategories, selectedCity]);

  const handleEventClick = (clickInfo) => {
    clickInfo.jsEvent.preventDefault();
    setSelectedEvent(clickInfo.event.extendedProps);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Calendar className="h-8 w-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Akce Vysočina</h1>
                <p className="text-sm text-gray-600">Co se děje?</p>
              </div>
            </div>
            
            {/* Vyhledávání */}
            <div className="flex gap-2 w-96">
              <Input
                placeholder="Hledat akce..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="flex-1"
              />
              <Button onClick={handleSearch} disabled={isSearching}>
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Výsledky vyhledávání */}
        {searchResults.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Výsledky vyhledávání ({searchResults.length})</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setSearchResults([])}>
                Zavřít
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4">
                {searchResults.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-4 gap-8">
          {/* Hlavní obsah - Kalendář */}
          <div className="lg:col-span-3">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Kalendář akcí
                  </CardTitle>
                  
                  <div className="flex gap-2">
                    {/* Filtr měst */}
                    <Select value={selectedCity} onValueChange={setSelectedCity}>
                      <SelectTrigger className="w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="vše">Všechna města</SelectItem>
                        {cities.map((city) => (
                          <SelectItem key={city.city} value={city.city}>
                            {city.city} ({city.count})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                {/* Kategorie checkboxy */}
                <div className="mt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Filter className="h-4 w-4 text-gray-500" />
                    <span className="text-sm font-medium text-gray-700">
                      Kategorie akcí
                      {selectedCategories.length > 0 && (
                        <span className="ml-2 text-blue-600">
                          ({selectedCategories.length} vybráno)
                        </span>
                      )}
                    </span>
                    {selectedCategories.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedCategories([])}
                        className="ml-auto h-7"
                      >
                        Zrušit vše
                      </Button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.filter(cat => cat.value !== 'vše').map((cat) => (
                      <button
                        key={cat.value}
                        onClick={() => toggleCategory(cat.value)}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                          selectedCategories.includes(cat.value)
                            ? `${cat.color} text-white shadow-md`
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-96 flex items-center justify-center">
                    <div className="text-gray-500">Načítání akcí...</div>
                  </div>
                ) : (
                  <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, listPlugin]}
                    initialView="dayGridMonth"
                    locale={csLocale}
                    headerToolbar={{
                      left: 'prev,next today',
                      center: 'title',
                      right: 'dayGridMonth,timeGridWeek,listWeek'
                    }}
                    events={events}
                    eventClick={handleEventClick}
                    height="auto"
                    eventDisplay="block"
                    displayEventTime={true}
                    eventTimeFormat={{
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false
                    }}
                  />
                )}
              </CardContent>
            </Card>

            {/* Nadcházející akce */}
            <Card className="mt-8">
              <CardHeader>
                <CardTitle>Nadcházející akce</CardTitle>
                <CardDescription>Nejbližších 6 akcí</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  {upcomingEvents.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1">
            {/* Detail vybrané akce */}
            {selectedEvent && (
              <Card className="sticky top-24">
                <CardHeader>
                  <CardTitle className="text-lg">Detail akce</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedEvent(null)}
                    className="absolute top-4 right-4"
                  >
                    ✕
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedEvent.imageUrl && (
                    <img
                      src={selectedEvent.imageUrl}
                      alt={selectedEvent.slug}
                      className="w-full h-48 object-cover rounded-lg"
                    />
                  )}
                  
                  <div>
                    <h3 className="font-semibold text-lg mb-2">
                      {events.find(e => e.extendedProps?.slug === selectedEvent.slug)?.title}
                    </h3>
                    
                    {selectedEvent.description && (
                      <p className="text-sm text-gray-600 mb-4">
                        {selectedEvent.description}
                      </p>
                    )}
                    
                    {selectedEvent.venueName && (
                      <div className="flex items-start gap-2 text-sm mb-2">
                        <MapPin className="h-4 w-4 mt-0.5 text-gray-500" />
                        <span>{selectedEvent.venueName}</span>
                      </div>
                    )}
                    
                    {selectedEvent.category && (
                      <Badge className="mt-2" style={{ backgroundColor: CATEGORY_COLORS[selectedEvent.category] }}>
                        {selectedEvent.category}
                      </Badge>
                    )}
                  </div>
                  
                  <Separator />
                  
                  <div className="flex gap-2">
                    <Button asChild className="flex-1">
                      <a href={`/akce/${selectedEvent.slug}`}>
                        Zobrazit detail
                      </a>
                    </Button>
                    
                    {selectedEvent.ticketUrl && (
                      <Button variant="outline" asChild>
                        <a href={selectedEvent.ticketUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Kategorie */}
            {!selectedEvent && (
              <Card className="sticky top-24">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Filter className="h-5 w-5" />
                    Kategorie
                  </CardTitle>
                  {selectedCategories.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedCategories([])}
                      className="mt-2"
                    >
                      Zrušit všechny filtry
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {CATEGORIES.filter(cat => cat.value !== 'vše').map((cat) => (
                      <button
                        key={cat.value}
                        onClick={() => toggleCategory(cat.value)}
                        className={`w-full text-left px-4 py-2 rounded-lg transition-colors ${
                          selectedCategories.includes(cat.value)
                            ? 'bg-blue-100 text-blue-900 font-medium'
                            : 'hover:bg-gray-100'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${cat.color}`} />
                          {cat.label}
                          {selectedCategories.includes(cat.value) && (
                            <span className="ml-auto">✓</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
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

// Komponenta pro zobrazení akce
function EventCard({ event }) {
  return (
    <a
      href={`/akce/${event.slug}`}
      className="block p-4 border rounded-lg hover:shadow-lg transition-shadow bg-white"
    >
      <div className="flex gap-4">
        {event.imageUrl && (
          <img
            src={event.imageUrl}
            alt={event.title}
            className="w-24 h-24 object-cover rounded-lg flex-shrink-0"
          />
        )}
        
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold mb-1 truncate">{event.title}</h3>
          
          <div className="flex items-center gap-1 text-sm text-gray-600 mb-2">
            <Clock className="h-3 w-3" />
            <span>
              {format(new Date(event.startAt), 'd. M. yyyy HH:mm', { locale: cs })}
            </span>
          </div>
          
          {event.venueName && (
            <div className="flex items-center gap-1 text-sm text-gray-600 mb-2">
              <MapPin className="h-3 w-3" />
              <span className="truncate">{event.venueName}</span>
            </div>
          )}
          
          {event.category && (
            <Badge className="text-xs" style={{ backgroundColor: CATEGORY_COLORS[event.category] }}>
              {event.category}
            </Badge>
          )}
        </div>
      </div>
    </a>
  );
}
