'use client';

import { useState, useEffect } from 'react';
import imageCompression from 'browser-image-compression';
import { Calendar, Database, RefreshCw, Settings, CheckCircle, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [sources, setSources] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [feedback, setFeedback] = useState([]);
  const [feedbackFilter, setFeedbackFilter] = useState({ type: 'all', status: 'all' });
  const [loading, setLoading] = useState(true);
  const [runningScrapers, setRunningScrapers] = useState({});
  const [authError, setAuthError] = useState(false);
  const [showAddEventForm, setShowAddEventForm] = useState(false);
  const [newEvent, setNewEvent] = useState({
    title: '',
    startDate: '',
    startTime: '17:00',
    endDate: '',
    endTime: '',
    isAllDay: false,
    city: 'Havlíčkův Brod',
    venueName: '',
    address: '',
    isOnline: false,
    category: 'kultura',
    description: '',
    price: '',
    currency: 'CZK',
    ticketUrl: '',
    sourceUrl: '',
    imageUrl: '',
    organizerName: '',
    organizerEmail: '',
    organizerPhone: '',
    organizerWeb: '',
    status: 'active'
  });
  const [addingEvent, setAddingEvent] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [showEventsManager, setShowEventsManager] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventsSearch, setEventsSearch] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  // Komprese a nahrání obrázku
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      // Komprese obrázku na max 300KB
      const options = {
        maxSizeMB: 0.3, // 300KB
        maxWidthOrHeight: 1200,
        useWebWorker: true,
        fileType: 'image/jpeg'
      };
      
      const compressedFile = await imageCompression(file, options);
      
      // Vytvoření base64 náhledu
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result;
        setImagePreview(base64String);
        setNewEvent({ ...newEvent, imageUrl: base64String });
      };
      reader.readAsDataURL(compressedFile);
      
      console.log(`Original: ${(file.size / 1024).toFixed(2)}KB → Compressed: ${(compressedFile.size / 1024).toFixed(2)}KB`);
    } catch (error) {
      console.error('Image compression error:', error);
      alert('Chyba při zpracování obrázku');
    } finally {
      setUploadingImage(false);
    }
  };

  // Basic Auth credentials
  const [credentials, setCredentials] = useState(null);

  useEffect(() => {
    // Prompt for credentials
    const username = prompt('Admin username:');
    const password = prompt('Admin password:');
    
    if (username && password) {
      const creds = btoa(`${username}:${password}`);
      setCredentials(creds);
    } else {
      setAuthError(true);
    }
  }, []);

  useEffect(() => {
    if (credentials) {
      fetchStats();
      fetchSources();
      fetchAnalytics();
      fetchFeedback();
    }
  }, [credentials]);
  
  useEffect(() => {
    if (credentials) {
      fetchFeedback();
    }
  }, [feedbackFilter]);

  const fetchAnalytics = async () => {
    try {
      const response = await fetch('/api/admin/analytics', {
        headers: {
          'Authorization': `Basic ${credentials}`
        }
      });
      
      if (response.status === 401) {
        setAuthError(true);
        return;
      }
      
      const data = await response.json();
      setAnalytics(data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    }
  };
  
  const fetchFeedback = async () => {
    try {
      const params = new URLSearchParams();
      if (feedbackFilter.type !== 'all') params.append('type', feedbackFilter.type);
      if (feedbackFilter.status !== 'all') params.append('status', feedbackFilter.status);
      
      const response = await fetch(`/api/admin/feedback?${params.toString()}`, {
        headers: {
          'Authorization': `Basic ${credentials}`
        }
      });
      
      if (response.status === 401) {
        setAuthError(true);
        return;
      }
      
      const data = await response.json();
      setFeedback(data);
    } catch (error) {
      console.error('Error fetching feedback:', error);
    }
  };
  
  const updateFeedbackStatus = async (feedbackId, status) => {
    try {
      const response = await fetch(`/api/admin/feedback/${feedbackId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status })
      });
      
      if (response.ok) {
        // Refresh feedback list
        fetchFeedback();
      }
    } catch (error) {
      console.error('Error updating feedback:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch('/api/admin/stats', {
        headers: {
          'Authorization': `Basic ${credentials}`
        }
      });
      
      if (response.status === 401) {
        setAuthError(true);
        return;
      }
      
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchSources = async () => {
    try {
      const response = await fetch('/api/admin/sources', {
        headers: {
          'Authorization': `Basic ${credentials}`
        }
      });
      
      if (response.status === 401) {
        setAuthError(true);
        return;
      }
      
      const data = await response.json();
      setSources(data);
    } catch (error) {
      console.error('Error fetching sources:', error);
    } finally {
      setLoading(false);
    }
  };

  const runScraper = async (sourceId) => {
    setRunningScrapers(prev => ({ ...prev, [sourceId]: true }));
    
    try {
      const response = await fetch(`/api/admin/sources/${sourceId}/run`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`
        }
      });
      
      const data = await response.json();
      alert(`Scraper dokončen!\nNalezeno akcí: ${data.eventsFound}`);
      
      // Refresh data
      await fetchStats();
      await fetchSources();
    } catch (error) {
      alert('Chyba při spuštění scraperu: ' + error.message);
    } finally {
      setRunningScrapers(prev => ({ ...prev, [sourceId]: false }));
    }
  };

  // Přidání nové události
  const handleAddEvent = async (e) => {
    e.preventDefault();
    setAddingEvent(true);
    
    try {
      const response = await fetch('/api/admin/events', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${credentials}`,
        },
        body: JSON.stringify(newEvent),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Chyba při přidávání události');
      }
      
      const data = await response.json();
      alert(`Událost úspěšně přidána!\nSlug: ${data.slug}`);
      
      // Reset formuláře
      setNewEvent({
        title: '',
        startDate: '',
        startTime: '17:00',
        endDate: '',
        endTime: '',
        isAllDay: false,
        city: 'Havlíčkův Brod',
        venueName: '',
        address: '',
        isOnline: false,
        category: 'kultura',
        description: '',
        price: '',
        currency: 'CZK',
        ticketUrl: '',
        sourceUrl: '',
        imageUrl: '',
        organizerName: '',
        organizerEmail: '',
        organizerPhone: '',
        organizerWeb: '',
        status: 'active'
      });
      setImagePreview(null);
      setShowAddEventForm(false);
      
      // Refresh stats
      await fetchStats();
    } catch (error) {
      alert('Chyba: ' + error.message);
    } finally {
      setAddingEvent(false);
    }
  };

  // Načtení událostí pro správu
  const fetchEvents = async (search = '') => {
    if (!credentials) return;
    setLoadingEvents(true);
    
    try {
      const url = search 
        ? `/api/admin/events?search=${encodeURIComponent(search)}&limit=50`
        : '/api/admin/events?limit=50';
        
      const response = await fetch(url, {
        headers: { 'Authorization': `Basic ${credentials}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setEvents(data.events || []);
      }
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoadingEvents(false);
    }
  };

  // Načtení duplicit
  const fetchDuplicates = async () => {
    if (!credentials) return;
    
    try {
      const response = await fetch('/api/admin/events/duplicates', {
        headers: { 'Authorization': `Basic ${credentials}` }
      });
      
      if (response.ok) {
        const data = await response.json();
        setDuplicates(data || []);
      }
    } catch (error) {
      console.error('Error fetching duplicates:', error);
    }
  };

  // Smazání události
  const handleDeleteEvent = async (eventId, eventTitle) => {
    if (!confirm(`Opravdu smazat akci?\n\n${eventTitle}\n\nID: ${eventId}`)) {
      return;
    }
    
    try {
      const response = await fetch(`/api/admin/events/${eventId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Basic ${credentials}` }
      });
      
      if (!response.ok) {
        throw new Error('Chyba při mazání');
      }
      
      const data = await response.json();
      alert(`✅ ${data.message}`);
      
      // Refresh seznamu
      await fetchEvents(eventsSearch);
      await fetchDuplicates();
      await fetchStats();
      
    } catch (error) {
      alert('❌ Chyba: ' + error.message);
    }
  };

  // Smazání události z feedbacku
  const handleDeleteEventFromFeedback = async (eventId, eventTitle) => {
    await handleDeleteEvent(eventId, eventTitle);
    // Refresh feedback list
    await fetchFeedback();
  };

  // Při otevření správy událostí načti data
  useEffect(() => {
    if (showEventsManager && credentials) {
      fetchEvents();
      fetchDuplicates();
    }
  }, [showEventsManager, credentials]);

  // Live search
  useEffect(() => {
    if (showEventsManager && credentials) {
      const timer = setTimeout(() => {
        fetchEvents(eventsSearch);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [eventsSearch, showEventsManager, credentials]);

  if (authError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Neautorizovaný přístup</CardTitle>
            <CardDescription>Neplatné přihlašovací údaje</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => window.location.reload()}>
              Zkusit znovu
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!credentials || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Načítání...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b shadow-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Settings className="h-8 w-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
              <p className="text-sm text-gray-600">Akce Vysočina</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Stats Cards */}
        {stats && (
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Celkem akcí
                </CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.totalEvents}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Nadcházející akce
                </CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.upcomingEvents}</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Aktivní zdroje
                </CardTitle>
                <Database className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats.sources}</div>
              </CardContent>
            </Card>
          </div>
        )}


        {/* Správa událostí - toggle button */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>🗑️ Správa událostí</CardTitle>
                <CardDescription>Mazání duplicit a problémových událostí</CardDescription>
              </div>
              <Button
                onClick={() => setShowEventsManager(!showEventsManager)}
                variant={showEventsManager ? 'secondary' : 'default'}
              >
                {showEventsManager ? 'Zavřít' : 'Otevřít správu'}
              </Button>
            </div>
          </CardHeader>
        </Card>

        {/* Manuální přidání události */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>➕ Přidat událost ručně</CardTitle>
                <CardDescription>Rychlé přidání události bez scraperu</CardDescription>
              </div>
              <Button
                onClick={() => setShowAddEventForm(!showAddEventForm)}
                variant={showAddEventForm ? 'secondary' : 'default'}
              >
                {showAddEventForm ? 'Zavřít' : 'Otevřít formulář'}
              </Button>
            </div>
          </CardHeader>
          
          {showAddEventForm && (
            <CardContent>
              <form onSubmit={handleAddEvent} className="space-y-6">
                {/* Základní informace */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Základní informace</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Název události */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-2">
                        Název události <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={newEvent.title}
                        onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="např. Koncert v parku"
                      />
                    </div>
                    
                    {/* Kategorie */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Kategorie <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={newEvent.category}
                        onChange={(e) => setNewEvent({ ...newEvent, category: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="kultura">Kultura</option>
                        <option value="sport">Sport</option>
                        <option value="hudba">Hudba</option>
                        <option value="divadlo">Divadlo</option>
                        <option value="vzdělání">Vzdělání</option>
                        <option value="pro-deti">Pro děti</option>
                        <option value="gastro">Gastro</option>
                        <option value="plesy">Plesy</option>
                        <option value="zábava">Zábava</option>
                        <option value="ostatní">Ostatní</option>
                      </select>
                    </div>
                    
                    {/* Status */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Stav akce
                      </label>
                      <select
                        value={newEvent.status}
                        onChange={(e) => setNewEvent({ ...newEvent, status: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="active">Aktivní</option>
                        <option value="cancelled">Zrušeno</option>
                        <option value="postponed">Odloženo</option>
                      </select>
                    </div>
                  </div>
                </div>
                
                {/* Datum a čas */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Datum a čas</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Datum začátku */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Datum začátku <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={newEvent.startDate}
                        onChange={(e) => setNewEvent({ ...newEvent, startDate: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                    
                    {/* Čas začátku */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Čas začátku <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        required
                        value={newEvent.startTime}
                        onChange={(e) => setNewEvent({ ...newEvent, startTime: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                    
                    {/* Datum konce */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Datum konce (volitelné)
                      </label>
                      <input
                        type="date"
                        value={newEvent.endDate}
                        onChange={(e) => setNewEvent({ ...newEvent, endDate: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                    
                    {/* Čas konce */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Čas konce (volitelné)
                      </label>
                      <input
                        type="time"
                        value={newEvent.endTime}
                        onChange={(e) => setNewEvent({ ...newEvent, endTime: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                    </div>
                    
                    {/* Celý den */}
                    <div className="md:col-span-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newEvent.isAllDay}
                          onChange={(e) => setNewEvent({ ...newEvent, isAllDay: e.target.checked })}
                          className="w-4 h-4"
                        />
                        <span className="text-sm font-medium">Celodenní akce</span>
                      </label>
                    </div>
                  </div>
                </div>
                
                {/* Lokace */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Místo konání</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Město */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Město <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={newEvent.city}
                        onChange={(e) => setNewEvent({ ...newEvent, city: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="Havlíčkův Brod">Havlíčkův Brod</option>
                        <option value="Jihlava">Jihlava</option>
                        <option value="Humpolec">Humpolec</option>
                        <option value="Žďár nad Sázavou">Žďár nad Sázavou</option>
                        <option value="Třebíč">Třebíč</option>
                        <option value="Pelhřimov">Pelhřimov</option>
                        <option value="Telč">Telč</option>
                        <option value="Světlá nad Sázavou">Světlá nad Sázavou</option>
                        <option value="Chotěboř">Chotěboř</option>
                        <option value="Velké Meziříčí">Velké Meziříčí</option>
                      </select>
                    </div>
                    
                    {/* Název místa */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Název místa
                      </label>
                      <input
                        type="text"
                        value={newEvent.venueName}
                        onChange={(e) => setNewEvent({ ...newEvent, venueName: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="např. Kulturní dům"
                      />
                    </div>
                    
                    {/* Adresa */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-2">
                        Adresa
                      </label>
                      <input
                        type="text"
                        value={newEvent.address}
                        onChange={(e) => setNewEvent({ ...newEvent, address: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="např. Nám. Míru 1"
                      />
                    </div>
                    
                    {/* Online akce */}
                    <div className="md:col-span-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newEvent.isOnline}
                          onChange={(e) => setNewEvent({ ...newEvent, isOnline: e.target.checked })}
                          className="w-4 h-4"
                        />
                        <span className="text-sm font-medium">Online akce</span>
                      </label>
                    </div>
                  </div>
                </div>
                
                {/* Popis */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Popis a detaily</h3>
                  <div className="grid gap-4">
                    {/* Popis */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Popis
                      </label>
                      <textarea
                        value={newEvent.description}
                        onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        rows="4"
                        placeholder="Krátký popis události..."
                      />
                    </div>
                  </div>
                </div>
                
                {/* Vstupenky a cena */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Vstupenky</h3>
                  <div className="grid md:grid-cols-3 gap-4">
                    {/* Cena */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Cena (0 = zdarma)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={newEvent.price}
                        onChange={(e) => setNewEvent({ ...newEvent, price: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="0"
                      />
                    </div>
                    
                    {/* Měna */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Měna
                      </label>
                      <select
                        value={newEvent.currency}
                        onChange={(e) => setNewEvent({ ...newEvent, currency: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                      >
                        <option value="CZK">CZK</option>
                        <option value="EUR">EUR</option>
                      </select>
                    </div>
                    
                    {/* Odkaz na vstupenky */}
                    <div className="md:col-span-1">
                      <label className="block text-sm font-medium mb-2">
                        Odkaz na vstupenky
                      </label>
                      <input
                        type="url"
                        value={newEvent.ticketUrl}
                        onChange={(e) => setNewEvent({ ...newEvent, ticketUrl: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                </div>
                
                {/* Pořadatel */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Pořadatel</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    {/* Název pořadatele */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-2">
                        Název pořadatele
                      </label>
                      <input
                        type="text"
                        value={newEvent.organizerName}
                        onChange={(e) => setNewEvent({ ...newEvent, organizerName: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="např. Kulturní centrum"
                      />
                    </div>
                    
                    {/* Email */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Email pořadatele
                      </label>
                      <input
                        type="email"
                        value={newEvent.organizerEmail}
                        onChange={(e) => setNewEvent({ ...newEvent, organizerEmail: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="info@example.cz"
                      />
                    </div>
                    
                    {/* Telefon */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Telefon pořadatele
                      </label>
                      <input
                        type="tel"
                        value={newEvent.organizerPhone}
                        onChange={(e) => setNewEvent({ ...newEvent, organizerPhone: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="+420 123 456 789"
                      />
                    </div>
                    
                    {/* Web pořadatele */}
                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium mb-2">
                        Web pořadatele
                      </label>
                      <input
                        type="url"
                        value={newEvent.organizerWeb}
                        onChange={(e) => setNewEvent({ ...newEvent, organizerWeb: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                </div>
                
                {/* Odkazy a média */}
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-blue-600">Odkazy a média</h3>
                  <div className="grid gap-4">
                    {/* URL události */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Odkaz na událost
                      </label>
                      <input
                        type="url"
                        value={newEvent.sourceUrl}
                        onChange={(e) => setNewEvent({ ...newEvent, sourceUrl: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg"
                        placeholder="https://..."
                      />
                    </div>
                  
                    {/* Fotka události */}
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Fotka události (max 300KB)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        disabled={uploadingImage}
                        className="w-full px-3 py-2 border rounded-lg"
                      />
                      {uploadingImage && (
                        <p className="text-sm text-gray-500 mt-1">Zpracovávám obrázek...</p>
                      )}
                      
                      {/* Náhled obrázku */}
                      {imagePreview && (
                        <div className="mt-3">
                          <img 
                            src={imagePreview} 
                            alt="Náhled" 
                            className="max-w-xs max-h-48 rounded-lg border"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setImagePreview(null);
                              setNewEvent({ ...newEvent, imageUrl: '' });
                            }}
                            className="text-sm text-red-600 hover:underline mt-2"
                          >
                            Odstranit obrázek
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex gap-2 pt-4">
                  <Button type="submit" disabled={addingEvent}>
                    {addingEvent ? 'Přidávám...' : '✓ Přidat událost'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddEventForm(false)}
                  >
                    Zrušit
                  </Button>
                </div>
              </form>
            </CardContent>
          )}
        </Card>

        {/* Analytics Section */}
        {analytics && analytics.summary && (
          <div className="mb-8 space-y-6">
            <h2 className="text-2xl font-bold">📊 Analytika návštěvnosti</h2>
            
            {/* Summary Cards */}
            <div className="grid md:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Zobrazení dnes</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {analytics.summary?.today?.pageViews || 0}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Posledních 7 dní</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {analytics.summary?.last7Days?.pageViews || 0}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Posledních 30 dní</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-purple-600">
                    {analytics.summary?.last30Days?.pageViews || 0}
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Celkem</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {analytics.summary?.total?.pageViews || 0}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    + {analytics.summary?.total?.eventViews || 0} zobrazení akcí
                  </p>
                </CardContent>
              </Card>
            </div>
            
            {/* Top Events */}
            {analytics.topEvents && analytics.topEvents.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>🔥 Nejpopulárnější akce</CardTitle>
                  <CardDescription>Top 10 nejčastěji zobrazovaných akcí</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {analytics.topEvents.map((event, idx) => (
                      <div key={event.slug} className="flex items-center justify-between py-2 border-b last:border-0">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="text-sm font-bold text-gray-400 w-6">{idx + 1}.</span>
                          <span className="text-sm truncate">{event.title}</span>
                        </div>
                        <Badge variant="secondary">{event.views} zobrazení</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Top Searches & Filters */}
            <div className="grid md:grid-cols-3 gap-6">
              {/* Top Searches */}
              {analytics.topSearches && analytics.topSearches.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>🔍 Nejčastější vyhledávání</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {analytics.topSearches.slice(0, 5).map((search, idx) => (
                        <div key={idx} className="flex items-center justify-between py-1">
                          <span className="text-sm truncate">{search.query}</span>
                          <Badge variant="outline" className="ml-2">{search.count}x</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {/* Top Cities */}
              {analytics.topCities && analytics.topCities.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>🏙️ Populární města</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {analytics.topCities.slice(0, 5).map((city, idx) => (
                        <div key={idx} className="flex items-center justify-between py-1">
                          <span className="text-sm">{city.city}</span>
                          <Badge variant="outline" className="ml-2">{city.count}x</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {/* Top Categories */}
              {analytics.topCategories && analytics.topCategories.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>🎭 Populární kategorie</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {analytics.topCategories.slice(0, 5).map((cat, idx) => (
                        <div key={idx} className="flex items-center justify-between py-1">
                          <span className="text-sm capitalize">{cat.category}</span>
                          <Badge variant="outline" className="ml-2">{cat.count}x</Badge>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
            
            {/* Visitor Demographics */}
            {analytics.visitors && (
              <div className="space-y-6">
                <h3 className="text-xl font-bold">👥 Demografické údaje návštěvníků</h3>
                
                <div className="grid md:grid-cols-3 gap-6">
                  {/* Devices */}
                  {analytics.visitors.devices && analytics.visitors.devices.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>📱 Zařízení</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analytics.visitors.devices.map((device, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1">
                              <span className="text-sm capitalize">{device.device || 'Unknown'}</span>
                              <Badge variant="secondary">{device.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  
                  {/* Browsers */}
                  {analytics.visitors.browsers && analytics.visitors.browsers.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>🌐 Prohlížeče</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analytics.visitors.browsers.slice(0, 5).map((browser, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1">
                              <span className="text-sm">{browser.browser}</span>
                              <Badge variant="secondary">{browser.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  
                  {/* OS */}
                  {analytics.visitors.os && analytics.visitors.os.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>💻 Operační systémy</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analytics.visitors.os.slice(0, 5).map((os, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1">
                              <span className="text-sm">{os.os}</span>
                              <Badge variant="secondary">{os.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
                
                <div className="grid md:grid-cols-2 gap-6">
                  {/* Languages */}
                  {analytics.visitors.languages && analytics.visitors.languages.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>🗣️ Jazyky</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analytics.visitors.languages.slice(0, 5).map((lang, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1">
                              <span className="text-sm uppercase">{lang.language}</span>
                              <Badge variant="secondary">{lang.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  
                  {/* Screen Resolutions */}
                  {analytics.visitors.screenResolutions && analytics.visitors.screenResolutions.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>📐 Rozlišení obrazovky</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {analytics.visitors.screenResolutions.slice(0, 5).map((res, idx) => (
                            <div key={idx} className="flex items-center justify-between py-1">
                              <span className="text-sm">{res.resolution}</span>
                              <Badge variant="secondary">{res.count}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Feedback Section */}
        <div className="mb-8">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>💬 Zpětná vazba a nahlášené problémy</CardTitle>
                  <CardDescription>Správa zpětné vazby od uživatelů</CardDescription>
                </div>
                <div className="flex gap-2">
                  <select
                    value={feedbackFilter.type}
                    onChange={(e) => setFeedbackFilter({...feedbackFilter, type: e.target.value})}
                    className="px-3 py-2 border rounded-md text-sm"
                  >
                    <option value="all">Všechny typy</option>
                    <option value="event_issue">Problém u akce</option>
                    <option value="general_feedback">Obecná zpětná vazba</option>
                  </select>
                  
                  <select
                    value={feedbackFilter.status}
                    onChange={(e) => setFeedbackFilter({...feedbackFilter, status: e.target.value})}
                    className="px-3 py-2 border rounded-md text-sm"
                  >
                    <option value="all">Všechny stavy</option>
                    <option value="new">Nové</option>
                    <option value="in_progress">Zpracovává se</option>
                    <option value="resolved">Vyřešeno</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {feedback.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Žádná zpětná vazba
                </div>
              ) : (
                <div className="space-y-4">
                  {feedback.map((item) => (
                    <div key={item.id} className="p-4 border rounded-lg">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            {item.type === 'event_issue' ? (
                              <Badge variant="destructive">Problém u akce</Badge>
                            ) : (
                              <Badge variant="default">Obecná zpětná vazba</Badge>
                            )}
                            
                            {item.status === 'new' && <Badge variant="outline">Nové</Badge>}
                            {item.status === 'in_progress' && <Badge className="bg-yellow-500">Zpracovává se</Badge>}
                            {item.status === 'resolved' && <Badge className="bg-green-500">Vyřešeno</Badge>}
                          </div>
                          
                          {item.type === 'event_issue' && item.eventTitle && (
                            <div className="text-sm mb-1">
                              <div className="font-medium">
                                Akce: <a href={`/akce/${item.eventSlug}`} target="_blank" rel="noopener" className="text-blue-600 hover:underline">{item.eventTitle}</a>
                              </div>
                              {item.eventId && (
                                <div className="mt-2 p-2 bg-gray-100 rounded border border-gray-300">
                                  <div className="text-xs font-semibold text-gray-700 mb-1">Event ID v databázi:</div>
                                  <div className="text-sm font-mono text-gray-900 break-all">
                                    {item.eventId}
                                  </div>
                                  <button
                                    onClick={() => handleDeleteEventFromFeedback(item.eventId, item.eventTitle)}
                                    className="mt-2 text-xs text-red-600 hover:text-red-800 hover:underline"
                                  >
                                    Smazat akci
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                          
                          {item.issueType && (
                            <div className="text-sm text-gray-600 mb-1">
                              Typ: {
                                item.issueType === 'wrong_date' ? 'Špatné datum nebo čas' :
                                item.issueType === 'wrong_location' ? 'Špatné místo konání' :
                                item.issueType === 'cancelled' ? 'Akce byla zrušena' :
                                'Jiný problém'
                              }
                            </div>
                          )}
                          
                          {item.description && (
                            <div className="text-sm text-gray-700 mb-2 mt-2 p-2 bg-gray-50 rounded">
                              {item.description}
                            </div>
                          )}
                          
                          {item.rating && (
                            <div className="flex items-center gap-1 mb-2">
                              <span className="text-sm text-gray-600">Hodnocení:</span>
                              {'⭐'.repeat(item.rating)}
                            </div>
                          )}
                          
                          {item.email && (
                            <div className="text-xs text-gray-500">
                              Email: {item.email}
                            </div>
                          )}
                          
                          <div className="text-xs text-gray-400 mt-1">
                            {format(new Date(item.timestamp), 'd. M. yyyy HH:mm', { locale: cs })}
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          {item.status !== 'resolved' && (
                            <Button
                              size="sm"
                              onClick={() => updateFeedbackStatus(item.id, 'resolved')}
                              className="bg-green-600 hover:bg-green-700"
                            >
                              ✓ Vyřešit
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sources Table */}
        <Card>
          <CardHeader>
            <CardTitle>Zdroje dat</CardTitle>
            <CardDescription>
              Správa scraperů a zdrojů událostí
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {sources.map((source) => (
                <div
                  key={source.id}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-semibold">{source.name}</h3>
                      <Badge variant={source.isActive ? 'default' : 'secondary'}>
                        {source.isActive ? 'Aktivní' : 'Neaktivní'}
                      </Badge>
                      <Badge variant="outline">{source.type}</Badge>
                    </div>
                    
                    <div className="text-sm text-gray-600 mb-2">
                      {source.url}
                    </div>
                    
                    <div className="flex items-center gap-4 text-sm">
                      {source.lastRunAt && (
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>
                            Poslední běh: {format(new Date(source.lastRunAt), 'd. M. yyyy HH:mm', { locale: cs })}
                          </span>
                        </div>
                      )}
                      
                      {source.lastStatus && (
                        <div className="flex items-center gap-1">
                          {source.lastStatus === 'ok' ? (
                            <CheckCircle className="h-3 w-3 text-green-600" />
                          ) : (
                            <XCircle className="h-3 w-3 text-red-600" />
                          )}
                          <span className={source.lastStatus === 'ok' ? 'text-green-600' : 'text-red-600'}>
                            {source.lastStatus === 'ok' ? 'OK' : 'Chyba'}
                          </span>
                        </div>
                      )}
                      
                      {source.eventsFound > 0 && (
                        <div>
                          Nalezeno akcí: {source.eventsFound}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <Button
                    onClick={() => runScraper(source.id)}
                    disabled={runningScrapers[source.id]}
                  >
                    {runningScrapers[source.id] ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Běží...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Spustit scraper
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Správa událostí */}
        {showEventsManager && (
          <Card className="mt-8">
            <CardHeader>
              <CardTitle>🗑️ Správa událostí</CardTitle>
              <CardDescription>Vyhledejte a smažte duplicitní nebo chybné události</CardDescription>
            </CardHeader>
            <CardContent>
              {/* Search */}
              <div className="mb-6">
                <Input
                  type="text"
                  placeholder="Hledat událost podle názvu, místa..."
                  value={eventsSearch}
                  onChange={(e) => setEventsSearch(e.target.value)}
                  className="max-w-md"
                />
              </div>

              {/* Duplicates Section */}
              {duplicates.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3 text-red-600">
                    ⚠️ Nalezené duplicity ({duplicates.length})
                  </h3>
                  <div className="space-y-4">
                    {duplicates.map((dup, idx) => (
                      <div key={idx} className="p-4 border-2 border-red-200 rounded-lg bg-red-50">
                        <div className="text-sm font-medium mb-2">
                          {dup.count}× duplicitní události:
                        </div>
                        <div className="space-y-2">
                          {dup.events.map((event) => (
                            <div key={event.id} className="flex items-center justify-between p-2 bg-white rounded">
                              <div className="flex-1">
                                <div className="font-medium">{event.title}</div>
                                <div className="text-xs text-gray-600">
                                  {new Date(event.startAt).toLocaleDateString('cs-CZ')} • {event.city} • {event.sourceName}
                                </div>
                                <div className="text-xs text-gray-400 font-mono">ID: {event.id}</div>
                              </div>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleDeleteEvent(event.id, event.title)}
                              >
                                Smazat
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Events List */}
              <div>
                <h3 className="text-lg font-semibold mb-3">
                  Všechny události ({events.length})
                </h3>
                
                {loadingEvents ? (
                  <div className="text-center py-8 text-gray-500">Načítání...</div>
                ) : events.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    Žádné události nenalezeny
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[500px] overflow-y-auto">
                    {events.map((event) => (
                      <div key={event.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                        <div className="flex-1">
                          <div className="font-medium">{event.title}</div>
                          <div className="text-sm text-gray-600">
                            {new Date(event.startAt).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric' })} • {event.city}
                          </div>
                          <div className="text-xs text-gray-400">
                            {event.sourceName}
                            <span className="font-mono ml-2">ID: {event.id}</span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(`/akce/${event.slug}`, '_blank')}
                          >
                            Zobrazit
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteEvent(event.id, event.title)}
                          >
                            Smazat
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Akce</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button onClick={() => window.location.href = '/'}>
              Zobrazit web
            </Button>
            <Button variant="outline" onClick={() => {
              fetchStats();
              fetchSources();
            }}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Obnovit data
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
