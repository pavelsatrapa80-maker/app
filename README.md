# Akce Vysočina - FÁZE 1: MVP

Agregátor kulturních, sportovních a společenských akcí pro Havlíčkův Brod.

## 🚀 Stav implementace

✅ **HOTOVO - FÁZE 1 MVP**

### Co je implementováno:

1. **Web s kalendářem akcí**
   - ✅ FullCalendar integrace (měsíční/týdenní/listový pohled)
   - ✅ Barevné kódování dle kategorií
   - ✅ Filtrace dle kategorií
   - ✅ Responzivní design

2. **Scraping z reálných zdrojů**
   - ✅ TIC Havlíčkův Brod (https://tic.muhb.cz/kalendar-akci/)
   - ✅ Playwright scraper s podporou paginace
   - ✅ Automatický scraping detailu každé akce
   - ✅ Deduplication pomocí hash

3. **API endpoints**
   - ✅ GET /api/events - Seznam akcí pro FullCalendar
   - ✅ GET /api/events/list - Seznam akcí pro list view
   - ✅ GET /api/events/upcoming - Nadcházející akce
   - ✅ GET /api/events/:slug - Detail akce
   - ✅ GET /api/search?q=... - Fulltext vyhledávání
   - ✅ GET /api/categories - Statistiky kategorií

4. **Detail stránky akcí**
   - ✅ SEO-optimalizované URL (/akce/[slug])
   - ✅ JSON-LD structured data (Schema.org Event)
   - ✅ Open Graph meta tags
   - ✅ Zobrazení všech detailů (datum, místo, organizátor, cena)
   - ✅ Obrázky akcí

5. **Vyhledávání**
   - ✅ Fulltext search přes title a description
   - ✅ MongoDB text index

6. **Admin panel**
   - ✅ Basic Auth ochrana (username: admin, password: admin123)
   - ✅ Statistiky (celkem akcí, nadcházející akce, aktivní zdroje)
   - ✅ Správa scraperů
   - ✅ Manuální spuštění scraperu
   - ✅ Inicializace zdrojů

7. **Databáze**
   - ✅ MongoDB s Mongoose
   - ✅ Event model s full-text indexy
   - ✅ ScraperSource model
   - ✅ Deduplication pomocí hash

## 📊 Statistiky

- **27 reálných akcí** načteno z TIC Havlíčkův Brod
- **Automatický scraping** s detailem každé akce
- **Kategorie**: hudba, divadlo, sport, vzdělání, pro děti, kultura, gastro, ostatní

## 🛠️ Tech Stack

- **Frontend**: Next.js 14 (App Router), Tailwind CSS, shadcn/ui
- **Backend**: Next.js API routes
- **Databáze**: MongoDB (Mongoose)
- **Scraping**: Playwright, date-fns
- **Kalendář**: FullCalendar React

## 🚀 Spuštění

### Požadavky

- Node.js 18+
- MongoDB
- Yarn

### Instalace

```bash
# Nainstalovat závislosti
yarn install

# Nainstalovat Playwright browsers
npx playwright install chromium

# Spustit MongoDB (pokud není již spuštěn)
sudo systemctl start mongodb

# Spustit vývojový server
yarn dev
```

### Konfigurace (.env)

```env
MONGO_URL=mongodb://localhost:27017
DB_NAME=akce_vysocina
NEXT_PUBLIC_BASE_URL=https://your-domain.com
ADMIN_USER=admin
ADMIN_PASS=admin123
```

## 📱 Přístup

- **Hlavní stránka**: https://events-vysocina.preview.emergentagent.com
- **Admin panel**: https://events-vysocina.preview.emergentagent.com/admin
  - Username: `admin`
  - Password: `admin123`

## 🔧 API dokumentace

### GET /api/events
Seznam akcí pro FullCalendar.

**Query parametry:**
- `from` (ISO date) - Filtr od data
- `to` (ISO date) - Filtr do data
- `category` (string) - Filtr dle kategorie
- `free` (boolean) - Pouze akce zdarma

**Response:**
```json
[
  {
    "id": "...",
    "title": "Název akce",
    "start": "2026-03-19T10:00:00.000Z",
    "end": "2026-03-19T16:00:00.000Z",
    "allDay": false,
    "color": "#3B8BD4",
    "url": "/akce/slug",
    "extendedProps": {
      "slug": "slug",
      "venueName": "Místo konání",
      "description": "Popis...",
      "imageUrl": "https://...",
      "category": "kultura"
    }
  }
]
```

### GET /api/events/upcoming?limit=6
Nejbližších N nadcházejících akcí.

### GET /api/events/:slug
Detail konkrétní akce.

### GET /api/search?q=query
Fulltext vyhledávání v názvech a popisech akcí.

### GET /api/admin/stats
Statistiky pro admin panel (vyžaduje Basic Auth).

### POST /api/admin/sources/:id/run
Manuální spuštění scraperu (vyžaduje Basic Auth).

### POST /api/admin/init
Inicializace zdrojů - vytvoří záznam pro TIC scraper (vyžaduje Basic Auth).

## 🎯 Scraping

### TIC Havlíčkův Brod scraper

Scraper automaticky:
1. Prochází prvních 3 stránek událostí
2. Pro každou událost načte detail stránku
3. Extrahuje všechny dostupné informace (název, datum, místo, organizátor, popis, obrázek)
4. Ukládá do databáze s deduplication hash
5. Automaticky mapuje kategorie z TIC na naše kategorie

**Spuštění scraperu:**

Přes admin panel nebo API:
```bash
curl -X POST http://localhost:3000/api/admin/sources/{sourceId}/run \
  -u admin:admin123
```

## 🔍 SEO

Každá detail stránka obsahuje:
- ✅ Dynamické meta tags (title, description)
- ✅ Open Graph tags pro social sharing
- ✅ JSON-LD structured data (Schema.org Event)
- ✅ Semantic HTML
- ✅ SEO-friendly URL slugy

## 📋 Definice hotovo (FÁZE 1)

- [x] Web dostupný na veřejné URL
- [x] Kalendář zobrazuje reálné akce z min. 1 zdroje (TIC HB)
- [x] Min. 27 indexovaných akcí v DB
- [x] Vyhledávání funguje
- [x] Detail stránka má JSON-LD structured data
- [x] Scraper běží na vyžádání
- [x] Admin panel přístupný pro správu zdrojů
- [x] Mobilní zobrazení funkční (responzivní design)

## 🚀 Další fáze (TODO)

### FÁZE 2 - Rozšíření
- [ ] Více zdrojů (RSS, iCal feeds)
- [ ] Leaflet mapy s polohou akcí
- [ ] Sitemap.xml generování
- [ ] Cron job pro pravidelný scraping (každých 6 hodin)
- [ ] Stránky dle kategorií (/kategorie/[kategorie])
- [ ] Pokročilé filtrování (datum, cena, místo)

### FÁZE 3 - Optimalizace
- [ ] SSG generování pro detail stránky
- [ ] ISR (Incremental Static Regeneration)
- [ ] CDN integrace
- [ ] Image optimization
- [ ] Core Web Vitals optimalizace

### FÁZE 4 - Monetizace
- [ ] Přihlášení organizátorů
- [ ] Zvýrazněné akce (boosted)
- [ ] Platební integrace
- [ ] Notifikace a newsletter

## 📝 Poznámky

- Všechny akce jsou aktuálně načteny z TIC Havlíčkův Brod
- Scraper podporuje různé formáty data (včetně celodenních akcí)
- Deduplication zajišťuje, že stejná akce není v DB duplicitně
- Admin přístup je chráněn Basic Auth

## 🐛 Známé omezení MVP

- FullCalendar lokalizace - funguje, ale některé texty jsou stále anglicky
- Scraper běží jen manuálně (cron job bude v FÁZI 2)
- Chybí geolokace (mapy budou v FÁZI 2)
- Není SSG/ISR (bude v FÁZI 3)

## 📞 Kontakt

Pro více informací o projektu nebo přidání dalších zdrojů událostí kontaktujte správce.
