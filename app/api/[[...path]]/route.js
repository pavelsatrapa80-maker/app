import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/db';
import Event from '@/lib/models/Event';
import ScraperSource from '@/lib/models/ScraperSource';
import Analytics from '@/lib/models/Analytics';
import Feedback from '@/lib/models/Feedback';
import { runTicScraper } from '@/lib/scrapers/ticScraper';
import { runKkvScraper } from '@/lib/scrapers/kkvScraper';
import { runDkoScraper } from '@/lib/scrapers/dkoScraper';
import { runDojihlavyScraper } from '@/lib/scrapers/dojihlavyScraper';
import { runHmaScraper } from '@/lib/scrapers/hmaScraper';
import { runJihlavaScraper } from '@/lib/scrapers/jihlavaScraper';
import { runHumpolecScraper } from '@/lib/scrapers/humpolecScraper';
import { runSvetlaScraper } from '@/lib/scrapers/svetlaScraper';
import { runZdarScraper } from '@/lib/scrapers/zdarScraper';
import { runBezeckyZavodScraper } from '@/lib/scrapers/bezeckyZavodScraper';
import { runFCSloHBScraper } from '@/lib/scrapers/fcSloHBScraper';
import { runFcSlovanHbScraper } from '@/lib/scrapers/fcslovanhbScraper';
import { runMdkoKinoProgramScraper } from '@/lib/scrapers/mdkoKinoProgramScraper';
import { eventHash, generateSlug, generateId } from '@/lib/utils/eventUtils';
import { runMdkoScraper } from '@/lib/scrapers/mdkoScraper';
import { runGmvhbScraper } from '@/lib/scrapers/gmvhbScraper';
import { runMdkoKinoScraper } from '@/lib/scrapers/mdkoKinoScraper';
import { runHdjScraper } from '@/lib/scrapers/hdjScraper';
import { runCekusScraper } from '@/lib/scrapers/cekusScraper';
import { runNuselskaScraper } from '@/lib/scrapers/nuselskaScraper';
import { CATEGORY_COLORS } from '@/lib/utils/eventUtils';

// Helper function to handle CORS
function handleCORS(response) {
  response.headers.set('Access-Control-Allow-Origin', process.env.CORS_ORIGINS || '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  return response;
}

// OPTIONS handler for CORS
export async function OPTIONS() {
  return handleCORS(new NextResponse(null, { status: 200 }));
}

// Basic Auth middleware
function checkBasicAuth(request) {
  const authHeader = request.headers.get('authorization');
  
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return false;
  }
  
  const base64Credentials = authHeader.split(' ')[1];
  const credentials = Buffer.from(base64Credentials, 'base64').toString('utf-8');
  const [username, password] = credentials.split(':');
  
  const validUsername = process.env.ADMIN_USER || 'admin';
  const validPassword = process.env.ADMIN_PASS || 'admin123';
  
  return username === validUsername && password === validPassword;
}

// Route handler function
async function handleRoute(request, { params }) {
  const { path = [] } = params;
  const route = `/${path.join('/')}`;
  const method = request.method;

  try {
    await connectToDatabase();

    // GET /api/events - Seznam akcí pro FullCalendar
    if (route === '/events' && method === 'GET') {
      const { searchParams } = new URL(request.url);
      const from = searchParams.get('from');
      const to = searchParams.get('to');
      const category = searchParams.get('category');
      const cities = searchParams.get('cities'); // Multi-select měst
      const freeOnly = searchParams.get('free') === 'true';
      const search = searchParams.get('search');

      // Začátek aktuálního týdne (pondělí) pro zobrazení celého týdne
      const getStartOfWeek = () => {
        const today = new Date();
        const dayOfWeek = today.getDay(); // 0 = neděle, 1 = pondělí, ...
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek; // Pokud je neděle, jdi -6 dní, jinak k pondělí
        const monday = new Date(today);
        monday.setDate(today.getDate() + diff);
        monday.setHours(0, 0, 0, 0);
        return monday;
      };

      const query = {
        status: 'active',
        startAt: { $gte: getStartOfWeek() } // Od začátku aktuálního týdne (pondělí)
      };

      if (from) {
        query.startAt = { $gte: new Date(from) };
      }
      if (to) {
        query.startAt = { ...query.startAt, $lte: new Date(to) };
      }
      if (category && category !== 'vše') {
        // Podpora pro více kategorií oddělených čárkou
        const categories = category.split(',').map(c => c.trim());
        if (categories.length > 1) {
          query.category = { $in: categories };
        } else {
          query.category = categories[0];
        }
      }
      if (cities && cities.trim()) {
        // Podpora pro více měst oddělených čárkou
        const cityList = cities.split(',').map(c => c.trim());
        query.city = { $in: cityList };
      }
      if (freeOnly) {
        query.price = 0;
      }
      
      // Live search v názvu, místě konání a popisu
      if (search && search.trim()) {
        const searchRegex = new RegExp(search.trim(), 'i');
        query.$or = [
          { title: searchRegex },
          { venueName: searchRegex },
          { description: searchRegex },
          { organizerName: searchRegex },
        ];
      }

      const events = await Event.find(query)
        .sort({ startAt: 1 })
        .limit(200)
        .lean();

      const formattedEvents = events.map(e => ({
        id: e.id,
        title: e.title,
        start: e.startAt,
        end: e.endAt,
        allDay: e.isAllDay,
        color: CATEGORY_COLORS[e.category] || CATEGORY_COLORS['ostatní'],
        url: `/akce/${e.slug}`,
        extendedProps: {
          slug: e.slug,
          venueName: e.venueName,
          description: e.description?.substring(0, 200),
          imageUrl: e.imageUrl,
          ticketUrl: e.ticketUrl,
          price: e.price,
          category: e.category,
        }
      }));

      return handleCORS(NextResponse.json(formattedEvents));
    }

    // GET /api/events/list - Seznam akcí pro list view
    if (route === '/events/list' && method === 'GET') {
      const { searchParams } = new URL(request.url);
      const limit = parseInt(searchParams.get('limit') || '20');
      const category = searchParams.get('category');
      const from = searchParams.get('from');
      const to = searchParams.get('to');

      const query = { status: 'active' };
      
      if (category && category !== 'vše') {
        query.category = category;
      }
      if (from) {
        query.startAt = { $gte: new Date(from) };
      }
      if (to) {
        query.startAt = { ...query.startAt, $lte: new Date(to) };
      }

      const events = await Event.find(query)
        .sort({ startAt: 1 })
        .limit(limit)
        .lean();

      return handleCORS(NextResponse.json(events));
    }

    // GET /api/events/upcoming - Nejbližších N akcí
    if (route === '/events/upcoming' && method === 'GET') {
      const { searchParams } = new URL(request.url);
      const limit = parseInt(searchParams.get('limit') || '1000'); // FÁZE 1: Změna defaultu z 6 na 1000
      const category = searchParams.get('category');
      const cities = searchParams.get('cities'); // Multi-select měst
      const search = searchParams.get('search');
      const date = searchParams.get('date'); // FÁZE 5: Konkrétní den (YYYY-MM-DD)
      const dateFrom = searchParams.get('dateFrom'); // FÁZE 5: Od data (rozsah)
      const dateTo = searchParams.get('dateTo'); // FÁZE 5: Do data (rozsah)

      const query = {
        status: 'active',
        startAt: { $gte: new Date() }
      };
      
      // FÁZE 5: Filtr podle konkrétního dne
      if (date) {
        const selectedDate = new Date(date);
        selectedDate.setHours(0, 0, 0, 0);
        const nextDay = new Date(selectedDate);
        nextDay.setDate(nextDay.getDate() + 1);
        
        // Pro konkrétní den zobrazit všechny akce z toho dne (i již proběhlé dnes)
        // Nezobrazovat jen když je celý den v minulosti
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (selectedDate < today) {
          // Celý den je v minulosti - nezobrazovat nic
          query.startAt = { $gte: new Date('2099-01-01') }; // Prázdný výsledek
        } else {
          // Den je dnes nebo v budoucnosti - zobrazit všechny akce z tohoto dne
          query.startAt = {
            $gte: selectedDate,
            $lt: nextDay
          };
        }
      }
      // FÁZE 5: Filtr podle rozsahu (týden) - nezobrazovat minulé celé dny
      else if (dateFrom && dateTo) {
        const fromDate = new Date(dateFrom);
        fromDate.setHours(0, 0, 0, 0);
        const toDate = new Date(dateTo);
        toDate.setDate(toDate.getDate() + 1);
        
        // Pro rozsah: nezahrnovat celé minulé dny
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const effectiveFromDate = fromDate < today ? today : fromDate;
        
        query.startAt = {
          $gte: effectiveFromDate,
          $lt: toDate
        };
      }
      
      // Filtry
      if (category && category !== 'vše') {
        const categories = category.split(',').map(c => c.trim());
        if (categories.length > 1) {
          query.category = { $in: categories };
        } else {
          query.category = categories[0];
        }
      }
      
      if (cities && cities.trim()) {
        // Podpora pro více měst oddělených čárkou
        const cityList = cities.split(',').map(c => c.trim());
        query.city = { $in: cityList };
      }
      
      // Live search
      if (search && search.trim()) {
        const searchRegex = new RegExp(search.trim(), 'i');
        query.$or = [
          { title: searchRegex },
          { venueName: searchRegex },
          { description: searchRegex },
          { organizerName: searchRegex },
        ];
      }

      const events = await Event.find(query)
        .sort({ startAt: 1 })
        .limit(limit)
        .lean();

      return handleCORS(NextResponse.json(events));
    }

    // GET /api/events/:slug - Detail akce
    if (route.startsWith('/events/') && route.split('/').length === 3 && method === 'GET') {
      const slug = route.split('/')[2];
      
      const event = await Event.findOne({ slug, status: 'active' }).lean();
      
      if (!event) {
        return handleCORS(NextResponse.json(
          { error: 'Event not found' },
          { status: 404 }
        ));
      }

      return handleCORS(NextResponse.json(event));
    }

    // GET /api/search - Fulltext search
    if (route === '/search' && method === 'GET') {
      const { searchParams } = new URL(request.url);
      const q = searchParams.get('q');
      const limit = parseInt(searchParams.get('limit') || '20');

      if (!q) {
        return handleCORS(NextResponse.json(
          { error: 'Query parameter "q" is required' },
          { status: 400 }
        ));
      }

      const events = await Event.find({
        $text: { $search: q },
        status: 'active',
      })
        .sort({ score: { $meta: 'textScore' }, startAt: 1 })
        .limit(limit)
        .lean();

      return handleCORS(NextResponse.json(events));
    }

    // GET /api/categories - Počty akcí per kategorie
    if (route === '/categories' && method === 'GET') {
      const categories = await Event.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);

      const result = categories.map(c => ({
        category: c._id,
        count: c.count
      }));

      return handleCORS(NextResponse.json(result));
    }

    // GET /api/cities - Seznam měst s počty akcí
    if (route === '/cities' && method === 'GET') {
      const cities = await Event.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: '$city', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);

      const result = cities.map(c => ({
        city: c._id,
        count: c.count
      }));

      return handleCORS(NextResponse.json(result));
    }

    // ==================== ADMIN ENDPOINTS ====================
    
    // GET /api/admin/stats - Statistiky
    if (route === '/admin/stats' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      const totalEvents = await Event.countDocuments({ status: 'active' });
      const upcomingEvents = await Event.countDocuments({
        status: 'active',
        startAt: { $gte: new Date() }
      });
      const sources = await ScraperSource.find().lean();

      return handleCORS(NextResponse.json({
        totalEvents,
        upcomingEvents,
        sources: sources.length,
        sourcesData: sources,
      }));
    }

    // GET /api/admin/sources - Seznam zdrojů
    if (route === '/admin/sources' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      const sources = await ScraperSource.find().sort({ createdAt: -1 }).lean();
      return handleCORS(NextResponse.json(sources));
    }

    // POST /api/admin/sources/:id/run - Spustit scraper
    if (route.match(/^\/admin\/sources\/[^/]+\/run$/) && method === 'POST') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      const sourceId = route.split('/')[3];
      const source = await ScraperSource.findOne({ id: sourceId }).lean();

      if (!source) {
        return handleCORS(NextResponse.json(
          { error: 'Source not found' },
          { status: 404 }
        ));
      }

      try {
        let count = 0;
        
        if (source.type === 'SCRAPER') {
          // Rozhodnutí podle URL zdroje
          if (source.url.includes('tic.muhb.cz')) {
            count = await runTicScraper(source, 6); // Sníženo z 15 na 6 pro prevenci timeoutu (~4-6 týdnů pokrytí)
          } else if (source.url.includes('kkvysociny.cz')) {
            count = await runKkvScraper(source);
          } else if (source.url.includes('dko.cz')) {
            count = await runDkoScraper(source);
          } else if (source.url.includes('dojihlavy.cz')) {
            count = await runDojihlavyScraper(source, 2);
          } else if (source.url.includes('hma.cz')) {
            count = await runHmaScraper(source);
          } else if (source.url.includes('jihlava.cz')) {
            count = await runJihlavaScraper(source, 5); // Zvýšeno na 5 pro pokrytí min. 2 týdnů
          } else if (source.url.includes('infohumpolec.cz')) {
            count = await runHumpolecScraper(source);
          } else if (source.url.includes('svetlans.cz')) {
            count = await runSvetlaScraper(source);
          } else if (source.url.includes('zdarns.cz')) {
            count = await runZdarScraper(source);
          } else if (source.url.includes('bezeckyzavod.cz')) {
            count = await runBezeckyZavodScraper(source);
          } else if (source.url.includes('fcslovanhb.cz')) {
            count = await runFCSloHBScraper(source);
          } else if (source.url.includes('sportmap.cz')) {
            count = await runFcSlovanHbScraper(source);
          } else if (source.url.includes('mdko.cz/program-kina')) {
            count = await runMdkoKinoProgramScraper(source);
          } else if (source.url.includes('mdko.cz')) {
            if (source.url.includes('databaze-filmu')) {
              count = await runMdkoKinoScraper(source);
            } else {
              count = await runMdkoScraper(source);
            }
          } else if (source.url.includes('gmvhb.cz')) {
            count = await runGmvhbScraper(source);
          } else if (source.url.includes('hdj.cz')) {
            count = await runHdjScraper(source);
          } else if (source.url.includes('cekus.eu')) {
            count = await runCekusScraper(source);
          } else if (source.url.includes('centrumnuselska.cz')) {
            count = await runNuselskaScraper(source);
          }
        } else if (source.type === 'RSS') {
          // RSS scrapers (currently none, but kept for future)
        }

        await ScraperSource.updateOne(
          { id: sourceId },
          {
            $set: {
              lastRunAt: new Date(),
              lastStatus: 'ok',
              eventsFound: count
            }
          }
        );

        return handleCORS(NextResponse.json({
          message: 'Scraper completed',
          eventsFound: count
        }));

      } catch (error) {
        await ScraperSource.updateOne(
          { id: sourceId },
          {
            $set: {
              lastRunAt: new Date(),
              lastStatus: 'error'
            }
          }
        );

        return handleCORS(NextResponse.json(
          { error: error.message },
          { status: 500 }
        ));
      }
    }

    // POST /api/admin/events - Přidání nové události ručně
    if (route === '/admin/events' && method === 'POST') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      try {
        const body = await request.json();
        const { 
          title, startDate, startTime, endDate, endTime, isAllDay,
          city, venueName, address, isOnline,
          category, description, 
          price, currency, ticketUrl,
          sourceUrl, imageUrl,
          organizerName, organizerEmail, organizerPhone, organizerWeb,
          status
        } = body;

        // Validace
        if (!title || !startDate || !startTime || !city || !category) {
          return handleCORS(NextResponse.json(
            { error: 'Chybí povinná pole: title, startDate, startTime, city, category' },
            { status: 400 }
          ));
        }

        // Vytvoření Date objektu pro začátek
        const [year, month, day] = startDate.split('-').map(Number);
        const [hours, minutes] = startTime.split(':').map(Number);
        const startAt = new Date(year, month - 1, day, hours, minutes, 0, 0);

        if (isNaN(startAt.getTime())) {
          return handleCORS(NextResponse.json(
            { error: 'Neplatné datum nebo čas začátku' },
            { status: 400 }
          ));
        }

        // Vytvoření Date objektu pro konec (volitelné)
        let endAt = startAt;
        if (endDate && endTime) {
          const [endYear, endMonth, endDay] = endDate.split('-').map(Number);
          const [endHours, endMinutes] = endTime.split(':').map(Number);
          endAt = new Date(endYear, endMonth - 1, endDay, endHours, endMinutes, 0, 0);
          
          if (isNaN(endAt.getTime())) {
            endAt = startAt; // Fallback na startAt pokud je endAt neplatný
          }
        }

        // Vytvoření události
        const hash = eventHash(title, startAt, city);
        const slug = generateSlug(title, startAt, hash);

        const eventData = {
          id: generateId(),
          title,
          slug,
          description: description || `${title} v ${city}`,
          startAt,
          endAt,
          isAllDay: isAllDay || false,
          venueName: venueName || city,
          address: address || '',
          city,
          isOnline: isOnline || false,
          price: price ? parseFloat(price) : null,
          currency: currency || 'CZK',
          ticketUrl: ticketUrl || '',
          sourceUrl: sourceUrl || '',
          imageUrl: imageUrl || '',
          sourceType: 'MANUAL',
          sourceName: 'Admin (manuální)',
          category,
          organizerName: organizerName || 'Admin',
          organizerEmail: organizerEmail || '',
          organizerPhone: organizerPhone || '',
          organizerWeb: organizerWeb || '',
          hash,
          status: status || 'active',
        };

        // Zkontroluj, jestli už událost existuje
        const existingEvent = await Event.findOne({ hash });
        
        if (existingEvent) {
          return handleCORS(NextResponse.json(
            { error: 'Událost s tímto názvem, datem a městem již existuje', slug: existingEvent.slug },
            { status: 409 }
          ));
        }

        const newEvent = await Event.create(eventData);

        return handleCORS(NextResponse.json({
          message: 'Událost úspěšně přidána',
          slug: newEvent.slug,
          id: newEvent.id
        }));

      } catch (error) {
        console.error('Error adding manual event:', error);
        return handleCORS(NextResponse.json(
          { error: error.message },
          { status: 500 }
        ));
      }
    }

    // GET /api/admin/events - Seznam všech událostí (pro správu)
    if (route === '/admin/events' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      try {
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search');
        const limit = parseInt(searchParams.get('limit') || '50');
        const page = parseInt(searchParams.get('page') || '1');
        
        const query = { status: 'active' };
        
        // Live search
        if (search && search.trim()) {
          const searchRegex = new RegExp(search.trim(), 'i');
          query.$or = [
            { title: searchRegex },
            { venueName: searchRegex },
            { city: searchRegex },
          ];
        }

        const skip = (page - 1) * limit;
        
        const [events, total] = await Promise.all([
          Event.find(query)
            .sort({ startAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
          Event.countDocuments(query)
        ]);

        return handleCORS(NextResponse.json({
          events,
          total,
          page,
          pages: Math.ceil(total / limit)
        }));

      } catch (error) {
        console.error('Error fetching events:', error);
        return handleCORS(NextResponse.json(
          { error: error.message },
          { status: 500 }
        ));
      }
    }

    // DELETE /api/admin/events/reset - Smaže všechny události (pro timezone fix)
    if (route === '/admin/events/reset' && method === 'DELETE') {
      if (!checkBasicAuth(request)) {
        return handleCORS(NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Admin Area"' } }
        ));
      }

      try {
        const deleteResult = await Event.deleteMany({});
        
        return handleCORS(NextResponse.json({
          success: true,
          message: 'All events deleted successfully',
          deleted: deleteResult.deletedCount,
          note: 'Scrapers will automatically refill the database with correct timezone on next run (daily at 02:00 UTC) or trigger manually via /api/admin/sources/:id/run'
        }));
      } catch (error) {
        console.error('❌ Delete events error:', error);
        return handleCORS(NextResponse.json(
          { 
            success: false,
            error: error.message 
          },
          { status: 500 }
        ));
      }
    }

    // DELETE /api/admin/events/:id - Smazání události
    if (route.match(/^\/admin\/events\/[^/]+$/) && method === 'DELETE') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      try {
        const eventId = route.split('/')[3];
        
        // Najdi a smaž událost
        const deletedEvent = await Event.findOneAndDelete({ id: eventId });
        
        if (!deletedEvent) {
          return handleCORS(NextResponse.json(
            { error: 'Událost nenalezena' },
            { status: 404 }
          ));
        }

        return handleCORS(NextResponse.json({
          message: 'Událost úspěšně smazána',
          event: {
            id: deletedEvent.id,
            title: deletedEvent.title,
            slug: deletedEvent.slug
          }
        }));

      } catch (error) {
        console.error('Error deleting event:', error);
        return handleCORS(NextResponse.json(
          { error: error.message },
          { status: 500 }
        ));
      }
    }

    // GET /api/admin/events/duplicates - Najdi duplicitní události
    if (route === '/admin/events/duplicates' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      try {
        // Najdi události se stejným hash (= duplikáty)
        const duplicates = await Event.aggregate([
          { $match: { status: 'active' } },
          {
            $group: {
              _id: '$hash',
              count: { $sum: 1 },
              events: {
                $push: {
                  id: '$id',
                  title: '$title',
                  slug: '$slug',
                  startAt: '$startAt',
                  city: '$city',
                  sourceName: '$sourceName'
                }
              }
            }
          },
          { $match: { count: { $gt: 1 } } },
          { $sort: { count: -1 } },
          { $limit: 50 }
        ]);

        return handleCORS(NextResponse.json(duplicates));

      } catch (error) {
        console.error('Error finding duplicates:', error);
        return handleCORS(NextResponse.json(
          { error: error.message },
          { status: 500 }
        ));
      }
    }

    // POST /api/admin/init - Inicializace zdrojů (pro první spuštění)
    if (route === '/admin/init' && method === 'POST') {
      if (!checkBasicAuth(request)) {
        return handleCORS(new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin"' }
        }));
      }

      // Zkontroluj, jestli už TIC zdroj existuje
      const existingTicSource = await ScraperSource.findOne({ 
        url: 'https://tic.muhb.cz/kalendar-akci/' 
      });

      if (!existingTicSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'TIC Havlíčkův Brod',
          url: 'https://tic.muhb.cz/kalendar-akci/',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }
      
      // Zkontroluj, jestli už KKV zdroj existuje
      const existingKkvSource = await ScraperSource.findOne({ 
        url: 'https://www.kkvysociny.cz/kalendar-akci' 
      });

      if (!existingKkvSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Krajská knihovna Vysočiny',
          url: 'https://www.kkvysociny.cz/kalendar-akci',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }
      
      // Zkontroluj, jestli už DKO zdroj existuje
      const existingDkoSource = await ScraperSource.findOne({ 
        url: 'https://www.dko.cz/program' 
      });

      if (!existingDkoSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Dům kultury Otto Jihlava',
          url: 'https://www.dko.cz/program',
          type: 'SCRAPER',
          city: 'Jihlava',
          isActive: true,
          config: {}
        });
      }
      
      // Zkontroluj, jestli už DoJihlavy zdroj existuje
      const existingDojihlavySource = await ScraperSource.findOne({ 
        url: 'https://www.dojihlavy.cz/akce' 
      });

      if (!existingDojihlavySource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'DoJihlavy.cz',
          url: 'https://www.dojihlavy.cz/akce',
          type: 'SCRAPER',
          city: 'Jihlava',
          isActive: true,
          config: {}
        });
      }

      // Zkontroluj HMA zdroj
      const existingHmaSource = await ScraperSource.findOne({ 
        url: 'https://www.hma.cz/program/' 
      });

      if (!existingHmaSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Horácká multifunkční aréna',
          url: 'https://www.hma.cz/program/',
          type: 'SCRAPER',
          city: 'Jihlava',
          isActive: true,
          config: {}
        });
      }
      
      // Město Jihlava zdroj
      const existingJihlavaSource = await ScraperSource.findOne({ 
        url: 'https://www.jihlava.cz/vismo/kalendar.asp?id_org=5967&p1=143554' 
      });

      if (!existingJihlavaSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Město Jihlava - Kalendář akcí',
          url: 'https://www.jihlava.cz/vismo/kalendar.asp?id_org=5967&p1=143554',
          type: 'SCRAPER',
          city: 'Jihlava',
          isActive: true,
          config: {}
        });
      }
      
      // InfoHumpolec zdroj
      const existingHumpolecSource = await ScraperSource.findOne({ 
        url: 'https://infohumpolec.cz/infocentrum/akce/' 
      });

      if (!existingHumpolecSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Info Humpolec',
          url: 'https://infohumpolec.cz/infocentrum/akce/',
          type: 'SCRAPER',
          city: 'Humpolec',
          isActive: true,
          config: {}
        });
      }
      
      // Světlá nad Sázavou zdroj
      const existingSvetlaSource = await ScraperSource.findOne({ 
        url: 'https://www.svetlans.cz/kalendar-udalosti' 
      });

      if (!existingSvetlaSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Světlá nad Sázavou',
          url: 'https://www.svetlans.cz/kalendar-udalosti',
          type: 'SCRAPER',
          city: 'Světlá nad Sázavou',
          isActive: true,
          config: {}
        });
      }
      
      // Ždár nad Sázavou zdroj
      const existingZdarSource = await ScraperSource.findOne({ 
        url: 'https://www.zdarns.cz/kultura-a-sport/dlouhodoby-kalendar-akci' 
      });

      if (!existingZdarSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Ždár nad Sázavou',
          url: 'https://www.zdarns.cz/kultura-a-sport/dlouhodoby-kalendar-akci',
          type: 'SCRAPER',
          city: 'Ždár nad Sázavou',
          isActive: true,
          config: {}
        });
      }
      
      // Běžecké závody Vysočina zdroj
      const existingBezeckySource = await ScraperSource.findOne({ 
        url: 'https://www.bezeckyzavod.cz/zavody/' 
      });

      if (!existingBezeckySource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Běžecké závody Vysočina',
          url: 'https://www.bezeckyzavod.cz/zavody/',
          type: 'SCRAPER',
          city: 'Vysočina (různá města)',
          isActive: true,
          config: {}
        });
      }
      
      // MDKO Havlíčkův Brod zdroj
      const existingMdkoSource = await ScraperSource.findOne({ 
        url: 'https://mdko.cz/program-divadla/' 
      });

      if (!existingMdkoSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'MDKO Havlíčkův Brod',
          url: 'https://mdko.cz/program-divadla/',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }
      
      // GMVHB Havlíčkův Brod zdroj
      const existingGmvhbSource = await ScraperSource.findOne({ 
        url: 'https://gmvhb.cz/akce/' 
      });

      if (!existingGmvhbSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'GMVHB Havlíčkův Brod',
          url: 'https://gmvhb.cz/akce/',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }
      
      // MDKO Kino Havlíčkův Brod zdroj
      const existingMdkoKinoSource = await ScraperSource.findOne({ 
        url: 'https://mdko.cz/databaze-filmu/' 
      });

      if (!existingMdkoKinoSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'MDKO Kino HB',
          url: 'https://mdko.cz/databaze-filmu/',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }
      
      // HDJ Jihlava zdroj
      const existingHdjSource = await ScraperSource.findOne({ 
        url: 'https://www.hdj.cz/program/2026-04' 
      });

      if (!existingHdjSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Horácké divadlo Jihlava',
          url: 'https://www.hdj.cz/program/2026-04',
          type: 'SCRAPER',
          city: 'Jihlava',
          isActive: true,
          config: {}
        });
      }

      // CEKUS Chotěboř HTML calendar scraper
      const existingCekusSource = await ScraperSource.findOne({ 
        name: 'CEKUS Chotěboř'
      });

      if (!existingCekusSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'CEKUS Chotěboř',
          url: 'https://www.cekus.eu/akce/',
          type: 'SCRAPER',
          city: 'Chotěboř',
          isActive: true,
          config: {}
        });
      } else {
        // Aktualizuj URL pokud je starý RSS feed
        if (existingCekusSource.url.includes('/feed/')) {
          await ScraperSource.updateOne(
            { _id: existingCekusSource._id },
            { $set: { url: 'https://www.cekus.eu/akce/', type: 'SCRAPER' } }
          );
        }
      }

      // Centrum Nuselská - Planetárium Havlíčkův Brod
      const existingNuselskaSource = await ScraperSource.findOne({ 
        name: 'Centrum Nuselská'
      });

      if (!existingNuselskaSource) {
        await ScraperSource.create({
          id: generateId(),
          name: 'Centrum Nuselská',
          url: 'https://www.centrumnuselska.cz/kalendar',
          type: 'SCRAPER',
          city: 'Havlíčkův Brod',
          isActive: true,
          config: {}
        });
      }

      const allSources = await ScraperSource.find();

      return handleCORS(NextResponse.json({
        message: 'Sources initialized',
        sources: allSources
      }));
    }
    
    // Analytics endpoints
    if (route === '/admin/analytics' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin Area"' }
        });
      }
      
      await connectToDatabase();
      
      const now = new Date();
      const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      
      // Celkový počet záznamů
      const totalPageViews = await Analytics.countDocuments({ type: 'page_view' });
      const totalEventViews = await Analytics.countDocuments({ type: 'event_view' });
      const totalSearches = await Analytics.countDocuments({ type: 'search' });
      
      // Dnes
      const todayPageViews = await Analytics.countDocuments({ 
        type: 'page_view',
        timestamp: { $gte: today }
      });
      
      // Posledních 7 dní
      const last7DaysViews = await Analytics.countDocuments({
        type: 'page_view',
        timestamp: { $gte: last7Days }
      });
      
      // Posledních 30 dní
      const last30DaysViews = await Analytics.countDocuments({
        type: 'page_view',
        timestamp: { $gte: last30Days }
      });
      
      // Top události (nejvíce zobrazené)
      const topEvents = await Analytics.aggregate([
        { $match: { type: 'event_view', eventSlug: { $exists: true } } },
        { $group: { _id: '$eventSlug', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      // Získej názvy top událostí
      const topEventsWithNames = await Promise.all(
        topEvents.map(async (item) => {
          const event = await Event.findOne({ slug: item._id });
          return {
            slug: item._id,
            title: event?.title || item._id,
            views: item.count
          };
        })
      );
      
      // Nejčastější vyhledávání
      const topSearches = await Analytics.aggregate([
        { $match: { type: 'search', searchQuery: { $exists: true, $ne: '' } } },
        { $group: { _id: '$searchQuery', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      // Populární filtry (města)
      const topCities = await Analytics.aggregate([
        { $match: { type: 'filter_use', filterType: 'city' } },
        { $group: { _id: '$filterValue', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      // Populární kategorie
      const topCategories = await Analytics.aggregate([
        { $match: { type: 'filter_use', filterType: 'category' } },
        { $group: { _id: '$filterValue', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      // Denní statistiky za posledních 30 dní
      const dailyStats = await Analytics.aggregate([
        { $match: { timestamp: { $gte: last30Days } } },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
              type: '$type'
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { '_id.date': 1 } }
      ]);
      
      // Statistiky návštěvníků
      const deviceStats = await Analytics.aggregate([
        { $match: { 'visitorInfo.deviceType': { $exists: true } } },
        { $group: { _id: '$visitorInfo.deviceType', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);
      
      const browserStats = await Analytics.aggregate([
        { $match: { 'visitorInfo.browser': { $exists: true } } },
        { $group: { _id: '$visitorInfo.browser', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      const osStats = await Analytics.aggregate([
        { $match: { 'visitorInfo.os': { $exists: true } } },
        { $group: { _id: '$visitorInfo.os', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);
      
      const languageStats = await Analytics.aggregate([
        { $match: { 'visitorInfo.language': { $exists: true } } },
        { $group: { _id: '$visitorInfo.language', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]);
      
      const screenResolutionStats = await Analytics.aggregate([
        { $match: { 'visitorInfo.screenResolution': { $exists: true } } },
        { $group: { _id: '$visitorInfo.screenResolution', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 }
      ]);
      
      return handleCORS(NextResponse.json({
        summary: {
          total: {
            pageViews: totalPageViews,
            eventViews: totalEventViews,
            searches: totalSearches
          },
          today: {
            pageViews: todayPageViews
          },
          last7Days: {
            pageViews: last7DaysViews
          },
          last30Days: {
            pageViews: last30DaysViews
          }
        },
        topEvents: topEventsWithNames,
        topSearches: topSearches.map(s => ({ query: s._id, count: s.count })),
        topCities: topCities.map(c => ({ city: c._id, count: c.count })),
        topCategories: topCategories.map(c => ({ category: c._id, count: c.count })),
        dailyStats,
        visitors: {
          devices: deviceStats.map(d => ({ device: d._id, count: d.count })),
          browsers: browserStats.map(b => ({ browser: b._id, count: b.count })),
          os: osStats.map(o => ({ os: o._id, count: o.count })),
          languages: languageStats.map(l => ({ language: l._id, count: l.count })),
          screenResolutions: screenResolutionStats.map(s => ({ resolution: s._id, count: s.count }))
        }
      }));
    }
    
    // Track event
    if (route === '/track' && method === 'POST') {
      await connectToDatabase();
      
      const body = await request.json();
      const { type, path, eventSlug, searchQuery, filterType, filterValue, visitorInfo } = body;
      
      // Vytvoř analytics záznam
      await Analytics.create({
        id: generateId(),
        type,
        path,
        eventSlug,
        searchQuery,
        filterType,
        filterValue,
        visitorInfo,
        userAgent: request.headers.get('user-agent'),
        timestamp: new Date()
      });
      
      return handleCORS(NextResponse.json({ success: true }));
    }

    // POST /api/feedback - Submit feedback
    if (route === '/feedback' && method === 'POST') {
      try {
        await connectToDatabase();
        
        const body = await request.json();
        const { type, eventSlug, eventTitle, issueType, description, rating, email } = body;
        
        console.log('[Feedback API] Received:', { type, eventSlug, eventTitle, issueType });
        
        // Validace
        if (!type || !['event_issue', 'general_feedback'].includes(type)) {
          return handleCORS(NextResponse.json(
            { error: 'Invalid feedback type' },
            { status: 400 }
          ));
        }
        
        if (type === 'event_issue' && !eventSlug) {
          return handleCORS(NextResponse.json(
            { error: 'Event slug is required for event issues' },
            { status: 400 }
          ));
        }
        
        // Vytvoř feedback záznam
        const feedbackData = {
          id: generateId(),
          type,
          description,
          email,
          status: 'new',
        };
        
        // Přidej pole podle typu feedbacku
        if (type === 'event_issue') {
          feedbackData.eventSlug = eventSlug;
          feedbackData.eventTitle = eventTitle;
          if (issueType) feedbackData.issueType = issueType;
          
          // Najdi event ID podle slug pro snadné mazání z admin panelu
          try {
            const event = await Event.findOne({ slug: eventSlug }, { id: 1 });
            console.log('[Feedback API] Found event:', event ? event.id : 'NOT FOUND');
            if (event) {
              feedbackData.eventId = event.id;
            }
          } catch (error) {
            console.error('[Feedback API] Error finding event ID:', error);
          }
        }
        
        if (type === 'general_feedback' && rating) {
          feedbackData.rating = rating;
        }
        
        console.log('[Feedback API] Creating feedback with data:', JSON.stringify(feedbackData, null, 2));
        
        const feedback = await Feedback.create(feedbackData);
        
        console.log('[Feedback API] Feedback created successfully:', feedback.id);
        
        return handleCORS(NextResponse.json({
          success: true,
          message: 'Děkujeme za zpětnou vazbu!',
          feedbackId: feedback.id
        }));
        
      } catch (error) {
        console.error('[Feedback API] ERROR:', error);
        return handleCORS(NextResponse.json(
          { error: error.message || 'Internal server error' },
          { status: 500 }
        ));
      }
    }
    
    // GET /api/admin/feedback - Get all feedback (admin only)
    if (route === '/admin/feedback' && method === 'GET') {
      if (!checkBasicAuth(request)) {
        return new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin Area"' }
        });
      }
      
      await connectToDatabase();
      
      const { searchParams } = new URL(request.url);
      const type = searchParams.get('type');
      const status = searchParams.get('status');
      
      const query = {};
      if (type && type !== 'all') query.type = type;
      if (status && status !== 'all') query.status = status;
      
      const feedback = await Feedback.find(query)
        .sort({ timestamp: -1 })
        .limit(100)
        .lean();
      
      return handleCORS(NextResponse.json(feedback));
    }
    
    // PATCH /api/admin/feedback/:id - Update feedback status
    if (route.startsWith('/admin/feedback/') && method === 'PATCH') {
      if (!checkBasicAuth(request)) {
        return new NextResponse('Unauthorized', {
          status: 401,
          headers: { 'WWW-Authenticate': 'Basic realm="Admin Area"' }
        });
      }
      
      await connectToDatabase();
      
      const feedbackId = route.split('/')[3];
      const body = await request.json();
      const { status, adminNote } = body;
      
      const updateData = { status };
      if (adminNote) updateData.adminNote = adminNote;
      if (status === 'resolved') updateData.resolvedAt = new Date();
      
      const feedback = await Feedback.findOneAndUpdate(
        { id: feedbackId },
        updateData,
        { new: true }
      );
      
      if (!feedback) {
        return handleCORS(NextResponse.json(
          { error: 'Feedback not found' },
          { status: 404 }
        ));
      }
      
      return handleCORS(NextResponse.json(feedback));
    }

    // POST /api/admin/fix-timezone - Reset událostí a oprava timezone
    if (route === '/admin/fix-timezone' && method === 'POST') {
      if (!checkBasicAuth(request)) {
        return handleCORS(NextResponse.json(
          { error: 'Unauthorized' },
          { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Admin Area"' } }
        ));
      }

      try {
        console.log('🔧 Starting timezone fix...');
        
        // 1. Smaž všechny staré události
        const deleteResult = await Event.deleteMany({});
        console.log(`✅ Deleted ${deleteResult.deletedCount} old events`);

        // 2. Načti aktivní scrapery
        const sources = await ScraperSource.find({ isActive: true }).lean();
        console.log(`📡 Found ${sources.length} active scrapers`);

        const scraperMap = {
          'TIC Havlíčkův Brod': runTicScraper,
          'KKV Havlíčkův Brod': runKkvScraper,
          'DKO Jihlava': runDkoScraper,
          'DoJihlavy.cz': runDojihlavyScraper,
          'Horácká multifunkční aréna': runHmaScraper,
          'Město Jihlava - Kalendář akcí': runJihlavaScraper,
          'Info Humpolec': runHumpolecScraper,
          'Světlá nad Sázavou': runSvetlaScraper,
          'Ždár nad Sázavou': runZdarScraper,
          'Běžecké závody Vysočina': runBezeckyZavodScraper,
          'FC Slovan HB': runFCSloHBScraper,
          'FC Slovan HB (Sportmap)': runFcSlovanHbScraper,
          'MDKO Kino Program': runMdkoKinoProgramScraper,
          'MDKO Havlíčkův Brod': runMdkoScraper,
          'GMVHB Havlíčkův Brod': runGmvhbScraper,
          'MDKO Kino HB': runMdkoKinoScraper,
          'Horácké divadlo Jihlava': runHdjScraper,
          'CEKUS Chotěboř': runCekusScraper,
          'Centrum Nuselská': runNuselskaScraper,
        };

        // 3. Spusť scrapery v pozadí (non-blocking)
        const results = [];
        let totalEvents = 0;

        // Spusť pouze prvních 3 scraperů pro rychlý test (timeout prevence)
        const limitedSources = sources.slice(0, 3);
        
        for (const source of limitedSources) {
          const scraperFn = scraperMap[source.name];
          
          if (!scraperFn) {
            console.log(`⚠️ Scraper for "${source.name}" not found`);
            continue;
          }

          try {
            console.log(`🔄 Running: ${source.name}`);
            const count = await scraperFn(source);
            totalEvents += count;
            
            results.push({
              name: source.name,
              status: 'success',
              count
            });

            await ScraperSource.updateOne(
              { _id: source._id },
              {
                $set: {
                  lastRunAt: new Date(),
                  lastStatus: 'success',
                  eventsFound: count,
                },
              }
            );
          } catch (error) {
            console.error(`❌ Error in ${source.name}:`, error.message);
            results.push({
              name: source.name,
              status: 'error',
              error: error.message
            });

            await ScraperSource.updateOne(
              { _id: source._id },
              {
                $set: {
                  lastRunAt: new Date(),
                  lastStatus: 'error',
                  lastError: error.message,
                },
              }
            );
          }
        }

        return handleCORS(NextResponse.json({
          success: true,
          message: 'Timezone fix completed',
          deleted: deleteResult.deletedCount,
          scrapersRun: limitedSources.length,
          totalSources: sources.length,
          totalEvents,
          results,
          note: 'Only first 3 scrapers run to prevent timeout. Run /api/admin/sources/:id/run for others or wait for automatic scrape at 02:00 UTC.'
        }));

      } catch (error) {
        console.error('❌ Timezone fix error:', error);
        return handleCORS(NextResponse.json(
          { 
            success: false,
            error: error.message 
          },
          { status: 500 }
        ));
      }
    }

    // Route not found
    return handleCORS(NextResponse.json(
      { error: `Route ${route} not found` },
      { status: 404 }
    ));

  } catch (error) {
    console.error('API Error:', error);
    return handleCORS(NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    ));
  }
}

// Export all HTTP methods
export const GET = handleRoute;
export const POST = handleRoute;
export const PUT = handleRoute;
export const DELETE = handleRoute;
export const PATCH = handleRoute;
