'use client';

import { useState, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import csLocale from '@fullcalendar/core/locales/cs';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';
import { trackPageView, trackSearch, trackFilterUse } from '@/lib/utils/analytics';
import { EventCardSkeleton, CalendarSkeleton } from '@/components/Skeletons';
import FeedbackModal from '@/components/FeedbackModal';
import { Calendar, Search, MapPin, Clock, Euro, ExternalLink, Filter, Flag, MessageSquare, SlidersHorizontal, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
  const [allUpcomingEvents, setAllUpcomingEvents] = useState([]); // FÁZE 5: Pro počítání eventCount v čipech
  const [loading, setLoading] = useState(true);
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedCities, setSelectedCities] = useState([]); // Multi-select města
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [cities, setCities] = useState([]);
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showCategoryFilters, setShowCategoryFilters] = useState(false); // Kolaps pro kategorie
  const [feedbackModal, setFeedbackModal] = useState({ isOpen: false, type: 'general_feedback', eventSlug: null, eventTitle: null });
  const [isRefreshing, setIsRefreshing] = useState(false); // Pull-to-refresh state
  const [pullDistance, setPullDistance] = useState(0); // Vzdálenost pull
  const [isCurrentWeek, setIsCurrentWeek] = useState(true); // Pro disable "Předchozí" tlačítka
  const [showCalendar, setShowCalendar] = useState(false); // Toggle pro kalendář - defaultně skrytý
  const [showFilters, setShowFilters] = useState(false); // Toggle pro zobrazení filtru (Krok 1)
  const [displayLimit, setDisplayLimit] = useState(20); // FÁZE 2: Paginace - zobrazit prvních 20 akcí
  const [selectedWeek, setSelectedWeek] = useState(null); // FÁZE 5: Rychlé volby týdnů ('thisWeek', 'nextWeek', null)
  
  // FÁZE 5: Vybraný konkrétní den - defaultně "Dnes"
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  });

  // Helper funkce pro získání začátku aktuálního týdne (pondělí)
  const getStartOfWeek = () => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = neděle, 1 = pondělí, ...
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  };

  // Počet aktivních filtrů (Krok 1)
  const getActiveFiltersCount = () => {
    let count = 0;
    if (selectedCities.length > 0) count += selectedCities.length;
    if (selectedCategories.length > 0) count += selectedCategories.length;
    return count;
  };

  // FÁZE 5 - Helper funkce pro generování čipů dnů
  const generateDayChips = () => {
    const chips = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Vypočítat rozsah aktuálního a příštího týdne pro zvýraznění
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() + diff);
    thisMonday.setHours(0, 0, 0, 0);
    
    const thisSunday = new Date(thisMonday);
    thisSunday.setDate(thisMonday.getDate() + 6);
    
    const nextMonday = new Date(thisMonday);
    nextMonday.setDate(thisMonday.getDate() + 7);
    
    const nextSunday = new Date(nextMonday);
    nextSunday.setDate(nextMonday.getDate() + 6);
    
    for (let i = 0; i < 14; i++) {
      // OPRAVA: Vytvořit nový Date objekt pro každý den
      const date = new Date(today.getTime());
      date.setDate(date.getDate() + i);
      
      // Získat název dne
      let dayLabel = '';
      if (i === 0) {
        dayLabel = 'Dnes';
      } else if (i === 1) {
        dayLabel = 'Zítra';
      } else {
        // Zkratka dne (Po, Út, St, Čt, Pá, So, Ne)
        const dayNames = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
        dayLabel = dayNames[date.getDay()];
      }
      
      // OPRAVA: Počítat akce z VŠECH nadcházejících akcí, ne jen filtrovaných
      const eventCount = allUpcomingEvents.filter(event => {
        const eventDate = new Date(event.startAt);
        eventDate.setHours(0, 0, 0, 0);
        return eventDate.getTime() === date.getTime();
      }).length;
      
      // Zkontrolovat, zda je den aktivní
      let isActive = false;
      
      // Individuální den vybraný
      if (selectedDate && !selectedWeek) {
        isActive = new Date(selectedDate).setHours(0,0,0,0) === date.getTime();
      }
      // Nebo je součástí vybraného týdne
      else if (selectedWeek === 'thisWeek') {
        isActive = date >= thisMonday && date <= thisSunday;
      }
      else if (selectedWeek === 'nextWeek') {
        isActive = date >= nextMonday && date <= nextSunday;
      }
      
      chips.push({
        date: date,
        label: dayLabel,
        dayNumber: date.getDate(),
        eventCount: eventCount,
        isActive: isActive,
        isEmpty: eventCount === 0
      });
    }
    
    return chips;
  };

  // FÁZE 5 - Handler pro kliknutí na čip dne
  const handleDayClick = (chipDate) => {
    const clickedDate = new Date(chipDate);
    clickedDate.setHours(0, 0, 0, 0);
    
    // Toggle: pokud je den už vybraný, zruš výběr
    if (selectedDate) {
      const currentSelected = new Date(selectedDate);
      currentSelected.setHours(0, 0, 0, 0);
      
      if (currentSelected.getTime() === clickedDate.getTime()) {
        setSelectedDate(null);
        return;
      }
    }
    
    // Vyber nový den
    setSelectedDate(clickedDate);
    
    // INTELIGENTNÍ SYNCHRONIZACE: Zjisti, do kterého týdne den patří
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayOfWeek = today.getDay();
    const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    
    // Tento týden: pondělí - neděle
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() + diff);
    thisMonday.setHours(0, 0, 0, 0);
    
    const thisSunday = new Date(thisMonday);
    thisSunday.setDate(thisMonday.getDate() + 6);
    thisSunday.setHours(23, 59, 59, 999);
    
    // Příští týden: pondělí - neděle
    const nextMonday = new Date(thisMonday);
    nextMonday.setDate(thisMonday.getDate() + 7);
    
    const nextSunday = new Date(nextMonday);
    nextSunday.setDate(nextMonday.getDate() + 6);
    nextSunday.setHours(23, 59, 59, 999);
    
    // Automaticky nastav správný týden
    if (clickedDate >= thisMonday && clickedDate <= thisSunday) {
      setSelectedWeek('thisWeek');
    } else if (clickedDate >= nextMonday && clickedDate <= nextSunday) {
      setSelectedWeek('nextWeek');
    } else {
      setSelectedWeek(null);
    }
    
    setDisplayLimit(20); // Reset paginace
  };

  const activeFiltersCount = getActiveFiltersCount();

  // Sdílení události
  const handleShareEvent = async (event) => {
    const eventUrl = `${window.location.origin}/akce/${event.slug}`;
    const shareData = {
      title: event.title || 'Akce na Vysočině',
      text: `${event.title}${event.venueName ? ` - ${event.venueName}` : ''}`,
      url: eventUrl
    };

    try {
      // Web Share API (podporuje WhatsApp, Messenger, atd.)
      if (navigator.share) {
        await navigator.share(shareData);
      } else {
        // Fallback: zkopírovat do schránky
        await navigator.clipboard.writeText(eventUrl);
        alert('Odkaz zkopírován do schránky! 📋');
      }
    } catch (error) {
      // Uživatel zrušil sdílení nebo chyba
      if (error.name !== 'AbortError') {
        console.error('Share error:', error);
      }
    }
  };

  // Pull-to-refresh handler - neměňte loading state, aby se kalendář neresetoval
  const handleRefresh = async () => {
    if (isRefreshing) return;
    
    setIsRefreshing(true);
    try {
      // Obnovíme data s aktuálními filtry BEZ změny loading state
      const params = new URLSearchParams();
      
      if (selectedCategories.length > 0) {
        params.append('category', selectedCategories.join(','));
      }
      
      if (selectedCities.length > 0) {
        params.append('cities', selectedCities.join(','));
      }
      
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }
      
      // Načteme data bez změny loading state
      const [eventsRes, upcomingRes, citiesRes] = await Promise.all([
        fetch(`/api/events?${params.toString()}`),
        fetch(`/api/events/upcoming?${params.toString()}`), // FÁZE 1: Odstraněn limit=6
        fetch('/api/cities')
      ]);
      
      const eventsData = await eventsRes.json();
      const upcomingData = await upcomingRes.json();
      const citiesData = await citiesRes.json();
      
      // Aktualizujeme data bez triggeru loading state
      setEvents(eventsData);
      setUpcomingEvents(upcomingData);
      setCities(citiesData);
      
    } catch (error) {
      console.error('Error refreshing:', error);
    } finally {
      setIsRefreshing(false);
      setPullDistance(0);
    }
  };

  // Načíst akce
  const fetchEvents = async (categories = [], cities = [], searchQuery = '') => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      
      if (categories.length > 0) {
        params.append('category', categories.join(','));
      }
      
      if (cities.length > 0) {
        params.append('cities', cities.join(','));
      }
      
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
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
  const fetchUpcomingEvents = async (categories = [], cities = [], searchQuery = '', dateFilter = null, weekFilter = null) => {
    try {
      const params = new URLSearchParams();
      // FÁZE 1: Odstraněn limit 6 - zobrazí se všechny nadcházející akce
      
      if (categories.length > 0) {
        params.append('category', categories.join(','));
      }
      
      if (cities.length > 0) {
        params.append('cities', cities.join(','));
      }
      
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }
      
      // FÁZE 5: Přidat filtr podle data
      if (dateFilter) {
        // Konkrétní den
        const dateStr = format(dateFilter, 'yyyy-MM-dd');
        params.append('date', dateStr);
      } else if (weekFilter === 'thisWeek') {
        // Tento týden (pondělí - neděle)
        const today = new Date();
        const dayOfWeek = today.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        
        const monday = new Date(today);
        monday.setDate(today.getDate() + diff);
        monday.setHours(0, 0, 0, 0);
        
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);
        
        params.append('dateFrom', format(monday, 'yyyy-MM-dd'));
        params.append('dateTo', format(sunday, 'yyyy-MM-dd'));
      } else if (weekFilter === 'nextWeek') {
        // Příští týden
        const today = new Date();
        const dayOfWeek = today.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        
        const nextMonday = new Date(today);
        nextMonday.setDate(today.getDate() + diff + 7);
        nextMonday.setHours(0, 0, 0, 0);
        
        const nextSunday = new Date(nextMonday);
        nextSunday.setDate(nextMonday.getDate() + 6);
        nextSunday.setHours(23, 59, 59, 999);
        
        params.append('dateFrom', format(nextMonday, 'yyyy-MM-dd'));
        params.append('dateTo', format(nextSunday, 'yyyy-MM-dd'));
      }
      
      const response = await fetch(`/api/events/upcoming?${params.toString()}`);
      const data = await response.json();
      setUpcomingEvents(data);
    } catch (error) {
      console.error('Error fetching upcoming events:', error);
    }
  };

  // FÁZE 5: Načíst VŠECHNY nadcházející akce (bez date filtru) pro počítání eventCount
  const fetchAllUpcomingEvents = async (categories = [], cities = [], searchQuery = '') => {
    try {
      const params = new URLSearchParams();
      
      if (categories.length > 0) {
        params.append('category', categories.join(','));
      }
      
      if (cities.length > 0) {
        params.append('cities', cities.join(','));
      }
      
      if (searchQuery.trim()) {
        params.append('search', searchQuery.trim());
      }
      
      // BEZ date filtru - načte všechny nadcházející akce
      const response = await fetch(`/api/events/upcoming?${params.toString()}`);
      const data = await response.json();
      setAllUpcomingEvents(data);
    } catch (error) {
      console.error('Error fetching all upcoming events:', error);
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
        // Track filter usage při přidání kategorie
        trackFilterUse('category', categoryValue);
        return [...prev, categoryValue];
      }
    });
  };

  // Toggle město
  const toggleCity = (cityValue) => {
    setSelectedCities(prev => {
      if (prev.includes(cityValue)) {
        return prev.filter(c => c !== cityValue);
      } else {
        // Track filter usage při přidání města
        trackFilterUse('city', cityValue);
        return [...prev, cityValue];
      }
    });
  };

  // FÁZE 5 - Handler pro rychlé volby týdnů
  const handleWeekSelect = (weekType) => {
    if (weekType === null) {
      // Klik na "Vše" - reset na dnešní datum
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      setSelectedDate(today);
      setSelectedWeek(null);
    } else {
      if (selectedWeek === weekType) {
        // Toggle: pokud je už vybraný, reset na dnes
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        setSelectedDate(today);
        setSelectedWeek(null);
      } else {
        setSelectedWeek(weekType);
        setSelectedDate(null); // Zruš individuální den při výběru týdne
        trackFilterUse('week', weekType);
      }
    }
    setDisplayLimit(20); // Reset paginace
  };

  // Debounced search - hledá při psaní s 300ms zpožděním
  useEffect(() => {
    const delaySearch = setTimeout(() => {
      if (searchQuery.trim()) {
        fetchEvents(selectedCategories, selectedCities, searchQuery);
        fetchUpcomingEvents(selectedCategories, selectedCities, searchQuery, selectedDate, selectedWeek);
        fetchAllUpcomingEvents(selectedCategories, selectedCities, searchQuery); // FÁZE 5
      } else {
        // Pokud je search prázdný, načti normální data
        fetchEvents(selectedCategories, selectedCities);
        fetchUpcomingEvents(selectedCategories, selectedCities, '', selectedDate, selectedWeek);
        fetchAllUpcomingEvents(selectedCategories, selectedCities); // FÁZE 5
      }
      // FÁZE 2: Reset paginace při změně search
      setDisplayLimit(20);
    }, 300);

    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  // FÁZE 5: useEffect pro sledování změn data a týdne
  useEffect(() => {
    fetchUpcomingEvents(selectedCategories, selectedCities, searchQuery, selectedDate, selectedWeek);
    setDisplayLimit(20); // Reset paginace
  }, [selectedDate, selectedWeek]);


  // Pull-to-refresh touch handlers
  useEffect(() => {
    let startY = 0;
    let currentY = 0;
    
    const handleTouchStart = (e) => {
      // Pouze pokud jsme na vrcholu stránky
      if (window.scrollY === 0) {
        startY = e.touches[0].clientY;
      }
    };
    
    const handleTouchMove = (e) => {
      if (startY === 0 || window.scrollY > 0) return;
      
      currentY = e.touches[0].clientY;
      const distance = currentY - startY;
      
      // Pouze pull dolů (kladná vzdálenost)
      if (distance > 0 && distance < 150) {
        setPullDistance(distance);
      }
    };
    
    const handleTouchEnd = () => {
      if (pullDistance > 80) {
        // Trigger refresh pokud je pull dostatečně dlouhý
        handleRefresh();
      } else {
        setPullDistance(0);
      }
      startY = 0;
    };
    
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });
    
    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [pullDistance, selectedCategories, selectedCities, searchQuery]);

  useEffect(() => {
    fetchEvents(selectedCategories, selectedCities, searchQuery);
    fetchUpcomingEvents(selectedCategories, selectedCities, searchQuery, selectedDate, selectedWeek);
    fetchCities();
    
    // FÁZE 5: Načíst všechny nadcházející akce pro počítání v čipech (bez date filtru)
    fetchAllUpcomingEvents(selectedCategories, selectedCities, searchQuery);
    
    // FÁZE 2: Reset paginace při změně filtrů
    setDisplayLimit(20);
    
    // Track page view on mount
    trackPageView('/');
  }, [selectedCategories, selectedCities]);

  // Dynamicky disable/enable tlačítko "Předchozí" podle aktuálního týdne
  useEffect(() => {
    const prevButton = document.querySelector('.fc-prev-button');
    
    if (prevButton) {
      if (isCurrentWeek) {
        // Jsme v aktuálním týdnu → DISABLE
        prevButton.disabled = true;
        prevButton.style.opacity = '0.4';
        prevButton.style.cursor = 'not-allowed';
        prevButton.style.pointerEvents = 'none';
        prevButton.setAttribute('title', 'Nelze zobrazit minulé týdny');
      } else {
        // Nejsme v aktuálním týdnu → ENABLE
        prevButton.disabled = false;
        prevButton.style.opacity = '1';
        prevButton.style.cursor = 'pointer';
        prevButton.style.pointerEvents = 'auto';
        prevButton.setAttribute('title', 'Předchozí týden');
      }
    }
  }, [isCurrentWeek]);

  const handleEventClick = (clickInfo) => {
    clickInfo.jsEvent.preventDefault();
    setSelectedEvent(clickInfo.event.extendedProps);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Pull-to-refresh indikátor */}
      {pullDistance > 0 && (
        <div 
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center bg-blue-500 text-white transition-all"
          style={{ 
            height: `${Math.min(pullDistance, 80)}px`,
            opacity: Math.min(pullDistance / 80, 1)
          }}
        >
          <div className="flex items-center gap-2">
            {isRefreshing ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                <span className="text-sm font-medium">Obnovuji...</span>
              </>
            ) : (
              <>
                <span className="text-2xl">↓</span>
                <span className="text-sm font-medium">
                  {pullDistance > 80 ? 'Pusťte pro obnovení' : 'Táhněte dolů'}
                </span>
              </>
            )}
          </div>
        </div>
      )}
      
      {/* Header - Mobile First */}
      <header className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="px-3 py-3 md:px-4 md:py-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Logo */}
            <div className="flex items-center gap-2 md:gap-3">
              <Calendar className="h-6 w-6 md:h-8 md:w-8 text-blue-600 flex-shrink-0" />
              <div>
                <h1 className="text-lg md:text-2xl font-bold text-gray-900">Akce Vysočina</h1>
                <p className="text-xs md:text-sm text-gray-600">Kam vyrazit na Vysočině?</p>
              </div>
            </div>
            
            {/* Vyhledávání + Filtr tlačítko - Full width on mobile */}
            <div className="flex gap-2 w-full md:w-auto">
              <Input
                placeholder="Hledat akci, místo nebo interpret..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 md:w-64 h-10"
              />
              {searchQuery && (
                <Button 
                  onClick={() => setSearchQuery('')} 
                  variant="ghost"
                  className="h-10 px-3"
                >
                  ✕
                </Button>
              )}
              
              {/* Toggle tlačítko pro Filtr - barevné s ikonou posuvníků! */}
              <Button 
                onClick={() => setShowCalendar(!showCalendar)}
                className="h-10 px-4 flex items-center gap-2 whitespace-nowrap bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white shadow-lg font-semibold"
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">Filtr</span>
                <span className="ml-1 text-xs">{showCalendar ? '▲' : '▼'}</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="px-3 py-4 md:px-4 md:py-8 max-w-7xl mx-auto">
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
                  <EventCard 
                    key={event.id} 
                    event={event}
                    onReportClick={(evt) => setFeedbackModal({ 
                      isOpen: true, 
                      type: 'event_issue', 
                      eventSlug: evt.slug, 
                      eventTitle: evt.title 
                    })}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div className="space-y-4">
          {/* Hlavní obsah - Kalendář (toggle pomocí CSS) */}
          <div style={{ display: showCalendar ? 'block' : 'none' }}>
            <Card>
              <CardHeader className="pb-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                      <Calendar className="h-4 w-4 md:h-5 md:w-5" />
                      Kalendář akcí
                    </CardTitle>
                  </div>
                  
                  {/* Filtr měst - Horizontální scrollovatelný seznam */}
                  <div className="w-full">
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin className="h-4 w-4 text-gray-500 flex-shrink-0" />
                      <span className="text-sm font-medium text-gray-700">
                        Města
                        {selectedCities.length > 0 && (
                          <span className="ml-2 text-blue-600">
                            ({selectedCities.length})
                          </span>
                        )}
                      </span>
                    </div>
                    
                    {/* Horizontální scrollovatelný kontejner */}
                    <div className="relative -mx-4 px-4 md:mx-0 md:px-0">
                      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
                        {/* Speciální čip "Všechna města" */}
                        <Badge
                          onClick={() => setSelectedCities([])}
                          className={`cursor-pointer px-3 py-1.5 text-xs md:text-sm whitespace-nowrap flex-shrink-0 snap-start transition-all ${
                            selectedCities.length === 0
                              ? 'bg-primary text-primary-foreground shadow-md'
                              : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                          }`}
                        >
                          Všechna města
                        </Badge>
                        
                        {/* Čipy pro jednotlivá města - seřazené abecedně */}
                        {cities
                          .sort((a, b) => a.city.localeCompare(b.city, 'cs'))
                          .map((city) => {
                            const isSelected = selectedCities.includes(city.city);
                            return (
                              <Badge
                                key={city.city}
                                onClick={() => toggleCity(city.city)}
                                className={`cursor-pointer px-3 py-1.5 text-xs md:text-sm whitespace-nowrap flex-shrink-0 snap-start transition-all ${
                                  isSelected
                                    ? 'bg-primary text-primary-foreground shadow-md'
                                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                                }`}
                              >
                                {city.city} ({city.count})
                                {isSelected && ' ✕'}
                              </Badge>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* FÁZE 5 - Filtr Den: Řádek 1 (Rychlé volby týdnů) */}
                <div className="mt-4 border-t pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="h-4 w-4 text-gray-500 flex-shrink-0" />
                    <span className="text-sm font-medium text-gray-700">Den</span>
                  </div>
                  
                  {/* Řádek 1: Rychlé volby týdnů */}
                  <div className="flex gap-2 mb-3">
                    {/* Tlačítko "Tento týden" */}
                    <Button
                      onClick={() => handleWeekSelect('thisWeek')}
                      variant={selectedWeek === 'thisWeek' ? 'default' : 'outline'}
                      size="sm"
                      className={`flex-1 h-9 text-xs md:text-sm font-semibold transition-all ${
                        selectedWeek === 'thisWeek'
                          ? 'bg-primary text-white shadow-md'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-primary'
                      }`}
                    >
                      <span>Tento týden</span>
                      {selectedWeek === 'thisWeek' && (
                        <Check className="ml-1.5 h-3.5 w-3.5" />
                      )}
                    </Button>
                    
                    {/* Tlačítko "Příští týden" */}
                    <Button
                      onClick={() => handleWeekSelect('nextWeek')}
                      variant={selectedWeek === 'nextWeek' ? 'default' : 'outline'}
                      size="sm"
                      className={`flex-1 h-9 text-xs md:text-sm font-semibold transition-all ${
                        selectedWeek === 'nextWeek'
                          ? 'bg-primary text-white shadow-md'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-primary'
                      }`}
                    >
                      <span>Příští týden</span>
                      {selectedWeek === 'nextWeek' && (
                        <Check className="ml-1.5 h-3.5 w-3.5" />
                      )}
                    </Button>
                    
                    {/* Tlačítko "Vše" */}
                    <Button
                      onClick={() => handleWeekSelect(null)}
                      variant={selectedWeek === null ? 'default' : 'outline'}
                      size="sm"
                      className={`flex-1 h-9 text-xs md:text-sm font-semibold transition-all ${
                        selectedWeek === null
                          ? 'bg-primary text-white shadow-md'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-primary'
                      }`}
                    >
                      <span>Vše</span>
                      {selectedWeek === null && (
                        <Check className="ml-1.5 h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                  
                  {/* Řádek 2: Horizontální scrollovatelné čipy dnů */}
                  <div className="relative -mx-4 px-4 md:mx-0 md:px-0">
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide snap-x snap-mandatory">
                      {generateDayChips().map((chip, index) => {
                        const dateTimestamp = chip.date.getTime();
                        return (
                          <button
                            key={index}
                            onClick={() => {
                              if (!chip.isEmpty) {
                                handleDayClick(chip.date);
                              }
                            }}
                            disabled={chip.isEmpty}
                            className={`
                              min-w-[56px] h-16 rounded-xl px-2 py-1.5
                              flex flex-col items-center justify-center gap-0.5
                              flex-shrink-0 snap-start transition-all
                              ${chip.isActive 
                                ? 'bg-primary text-white shadow-md' 
                                : chip.isEmpty
                                  ? 'bg-gray-100 text-gray-400 opacity-50 cursor-not-allowed'
                                  : 'bg-white text-gray-900 border border-gray-200 hover:border-primary cursor-pointer'
                              }
                            `}
                          >
                            {/* Řádek 1: Název dne */}
                            <span className="text-[11px] font-semibold uppercase leading-tight">
                              {chip.label}
                            </span>
                            
                            {/* Řádek 2: Číslo dne */}
                            <span className="text-sm font-bold leading-tight">
                              {chip.dayNumber}.
                            </span>
                            
                            {/* Řádek 3: Počet akcí */}
                            <span className={`text-[11px] leading-tight ${
                              chip.isActive ? 'text-white' : 'text-gray-600'
                            }`}>
                              {chip.eventCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    
                    {/* Fade gradient vpravo */}
                    <div className="absolute top 0 right-0 w-8 h-full bg-gradient-to-l from-white to-transparent pointer-events-none md:hidden" />
                  </div>
                </div>
                
                {/* Kategorie - Kolapsibilní sekce */}
                <div className="mt-4 border-t pt-4">
                  <button
                    onClick={() => setShowCategoryFilters(!showCategoryFilters)}
                    className="flex items-center justify-between w-full text-left group"
                  >
                    <div className="flex items-center gap-2">
                      <Filter className="h-4 w-4 text-gray-500" />
                      <span className="text-sm font-medium text-gray-700">
                        Kategorie
                        {selectedCategories.length > 0 && (
                          <span className="ml-2 text-blue-600">
                            ({selectedCategories.length})
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedCategories.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedCategories([]);
                          }}
                          className="h-7 text-xs hover:bg-red-100 hover:text-red-600"
                        >
                          Zrušit
                        </Button>
                      )}
                      <span className={`text-gray-400 transition-transform ${showCategoryFilters ? 'rotate-180' : ''}`}>
                        ▼
                      </span>
                    </div>
                  </button>
                  
                  {/* Kategorie checkboxy - zobrazí se po kliknutí */}
                  {showCategoryFilters && (
                    <div className="mt-3 flex flex-wrap gap-2 animate-in slide-in-from-top-2 duration-200">
                      {CATEGORIES.filter(cat => cat.value !== 'vše').map((cat) => (
                        <button
                          key={cat.value}
                          onClick={() => toggleCategory(cat.value)}
                          className={`px-3 py-2 rounded-full text-xs md:text-sm font-medium transition-all ${
                            selectedCategories.includes(cat.value)
                              ? `${cat.color} text-white shadow-md`
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 active:bg-gray-300'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-2 md:p-6">
                {loading ? (
                  <CalendarSkeleton />
                ) : (
                  <FullCalendar
                    plugins={[dayGridPlugin, timeGridPlugin, listPlugin]}
                    initialView="dayGridWeek"
                    locale={csLocale}
                    headerToolbar={{
                      left: 'prev,next',
                      center: 'title',
                      right: 'today'
                    }}
                    buttonText={{
                      today: 'Dnes'
                    }}
                    titleFormat={{
                      month: 'long',    // Plný název měsíce (ledna, února, března...)
                      day: 'numeric'    // Číslo dne
                    }}
                    dayHeaderFormat={{
                      weekday: 'short', // Po, Út, St...
                      day: 'numeric'    // 6, 7, 8...
                    }}
                    dayHeaderContent={(arg) => {
                      // Custom formátování záhlaví - dvoupísmenná zkratka + číslo bez tečky
                      const dayNames = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
                      const dayNum = arg.date.getDate();
                      const dayName = dayNames[arg.date.getDay()];
                      return `${dayName} ${dayNum}`;
                    }}
                    events={events}
                    eventClick={handleEventClick}
                    height="auto"
                    eventDisplay="block"
                    displayEventTime={false}
                    eventTimeFormat={{
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false
                    }}
                    dayMaxEvents={3}
                    moreLinkText="více"
                    validRange={{
                      start: (() => {
                        // Začátek aktuálního týdne (pondělí) - pro týdenní pohled
                        const today = new Date();
                        const dayOfWeek = today.getDay(); // 0 = neděle, 1 = pondělí, ...
                        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Pokud je neděle, jdi -6 dní, jinak k pondělí
                        const monday = new Date(today);
                        monday.setDate(today.getDate() + diff);
                        monday.setHours(0, 0, 0, 0);
                        return monday.toISOString().split('T')[0];
                      })()
                    }}
                    datesSet={(dateInfo) => {
                      // Callback volaný při každé změně zobrazovaného data (navigace)
                      const viewStart = new Date(dateInfo.start);
                      viewStart.setHours(0, 0, 0, 0);
                      
                      const currentWeekStart = getStartOfWeek();
                      
                      // Porovnat timestamps
                      const isCurrent = viewStart.getTime() === currentWeekStart.getTime();
                      
                      setIsCurrentWeek(isCurrent);
                    }}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {/* Nadcházející akce - VŽDY viditelné */}
          <Card className="mt-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-base md:text-lg">Nadcházející akce</CardTitle>
                <CardDescription className="text-xs md:text-sm">
                  {/* FÁZE 2: Dynamické počítadlo zobrazených akcí */}
                  {upcomingEvents.length > 0 ? (
                    `Zobrazeno: 1–${Math.min(displayLimit, upcomingEvents.length)} z ${upcomingEvents.length} akcí`
                  ) : (
                    'Žádné akce'
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-3 md:p-6">
                <div className="grid gap-3 md:grid-cols-2 md:gap-4">
                  {upcomingEvents.length === 0 && loading ? (
                    <>
                      {[...Array(6)].map((_, i) => (
                        <EventCardSkeleton key={i} />
                      ))}
                    </>
                  ) : upcomingEvents.length === 0 ? (
                    <div className="col-span-2 text-center py-8 text-gray-500">
                      Žádné nadcházející akce
                    </div>
                  ) : (
                    <>
                      {/* FÁZE 2: Zobrazit pouze prvních displayLimit akcí */}
                      {upcomingEvents.slice(0, displayLimit).map((event) => (
                        <EventCard 
                          key={event.id} 
                          event={event}
                          onReportClick={(evt) => setFeedbackModal({ 
                            isOpen: true, 
                            type: 'event_issue', 
                            eventSlug: evt.slug, 
                            eventTitle: evt.title 
                          })}
                        />
                      ))}
                    </>
                  )}
                </div>
                
                {/* FÁZE 2: Tlačítko "Načíst dalších 20" */}
                {upcomingEvents.length > displayLimit && (
                  <div className="mt-4 text-center">
                    <Button 
                      onClick={() => setDisplayLimit(prev => prev + 20)}
                      variant="outline"
                      className="w-full md:w-auto"
                    >
                      Načíst dalších 20
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

          {/* Detail vybrané akce - Modal na mobilu */}
          {selectedEvent && (
            <>
              {/* Overlay */}
              <div 
                className="fixed inset-0 bg-black/50 z-40 md:hidden"
                onClick={() => setSelectedEvent(null)}
              />
              
              {/* Modal Card */}
              <Card className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl max-h-[80vh] overflow-y-auto md:hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base pr-8">Detail akce</CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedEvent(null)}
                      className="absolute top-3 right-3 h-8 w-8 p-0"
                    >
                      ✕
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pb-6">
                  {selectedEvent.imageUrl && (
                    <img
                      src={selectedEvent.imageUrl}
                      alt={selectedEvent.slug}
                      className="w-full h-40 object-cover rounded-lg"
                    />
                  )}
                  
                  <div>
                    <h3 className="font-semibold text-base mb-2">
                      {events.find(e => e.extendedProps?.slug === selectedEvent.slug)?.title}
                    </h3>
                    
                    {selectedEvent.description && (
                      <p className="text-sm text-gray-600 mb-3">
                        {selectedEvent.description}
                      </p>
                    )}
                    
                    {selectedEvent.venueName && (
                      <div className="flex items-start gap-2 text-sm mb-2">
                        <MapPin className="h-4 w-4 mt-0.5 text-gray-500 flex-shrink-0" />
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
                    <Button asChild className="flex-1 h-11">
                      <a href={`/akce/${selectedEvent.slug}`}>
                        Zobrazit detail
                      </a>
                    </Button>
                    
                    <Button 
                      variant="outline" 
                      onClick={() => handleShareEvent(selectedEvent)}
                      className="h-11 px-4"
                      title="Sdílet událost"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                    </Button>
                    
                    {selectedEvent.ticketUrl && (
                      <Button variant="outline" asChild className="h-11 px-4">
                        <a href={selectedEvent.ticketUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white mt-8 md:mt-16 py-6 md:py-8">
        <div className="px-4">
          {/* Mobile Feedback Banner */}
          <div className="md:hidden mb-6">
            <button
              onClick={() => setFeedbackModal({ isOpen: true, type: 'general_feedback', eventSlug: null, eventTitle: null })}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 px-6 rounded-lg flex flex-col items-center gap-3 transition-colors shadow-md"
            >
              <span className="text-base font-medium flex items-center gap-2">
                <span className="text-xl">✉️</span>
                Chybí akce nebo chyba?
              </span>
              <span className="w-full py-2 bg-white/10 rounded-md text-sm font-semibold">
                Napište nám →
              </span>
            </button>
          </div>
          
          <div className="text-center">
            <p className="text-sm md:text-base text-gray-400">
              © 2026 Akce Vysočina
            </p>
          </div>
        </div>
      </footer>
      
      {/* Floating Feedback Button - Desktop Only */}
      <button
        onClick={() => setFeedbackModal({ isOpen: true, type: 'general_feedback', eventSlug: null, eventTitle: null })}
        className="hidden md:flex fixed right-6 bottom-6 bg-blue-600 hover:bg-blue-700 text-white p-4 rounded-full shadow-lg transition-all hover:scale-110 z-40"
        title="Zpětná vazba"
      >
        <MessageSquare className="h-6 w-6" />
      </button>
      
      {/* Feedback Modal */}
      <FeedbackModal
        isOpen={feedbackModal.isOpen}
        onClose={() => setFeedbackModal({ isOpen: false, type: 'general_feedback', eventSlug: null, eventTitle: null })}
        type={feedbackModal.type}
        eventSlug={feedbackModal.eventSlug}
        eventTitle={feedbackModal.eventTitle}
      />
    </div>
  );
}

// Komponenta pro zobrazení akce - Mobile First
function EventCard({ event, onReportClick }) {
  const handleReportClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onReportClick(event);
  };

  return (
    <div className="relative p-3 md:p-4 border rounded-lg hover:shadow-lg transition-shadow bg-white">
      <a href={`/akce/${event.slug}`} className="block">
        <div className="flex gap-3">
          {event.imageUrl && (
            <img
              src={event.imageUrl}
              alt={event.title}
              className="w-20 h-20 md:w-24 md:h-24 object-cover rounded-lg flex-shrink-0"
            />
          )}
          
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm md:text-base mb-1 line-clamp-2">{event.title}</h3>
            
            <div className="flex items-center gap-1 text-xs md:text-sm text-gray-600 mb-2">
              <Clock className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">
                {format(new Date(event.startAt), 'd. M. yyyy HH:mm', { locale: cs })}
              </span>
            </div>
            
            {event.venueName && (
              <div className="flex items-center gap-1 text-xs md:text-sm text-gray-600 mb-2">
                <MapPin className="h-3 w-3 flex-shrink-0" />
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
      
      {/* Report Button */}
      <button
        onClick={handleReportClick}
        className="absolute top-2 right-2 text-gray-400 hover:text-orange-500 transition-colors p-1"
        title="Nahlásit problém"
      >
        <Flag className="h-4 w-4" />
      </button>
    </div>
  );
}
