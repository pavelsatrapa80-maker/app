# 🎨 Vizuální Diagram - Scraper Workflow

## Preview Prostředí (FUNGUJE ✅)

```
┌────────────────────────────────────────────────────────────────────┐
│                    PREVIEW ENVIRONMENT                              │
│              events-vysocina.preview.emergentagent.com              │
└────────────────────────────────────────────────────────────────────┘
                                ↓
┌────────────────────────────────────────────────────────────────────┐
│  TRIGGER: Manuální / Automatický / Admin UI                        │
│  • node scripts/run-scrapers.js                                    │
│  • Supervisor cron (02:00 UTC denně)                               │
│  • POST /api/admin/sources/:id/run                                 │
└────────────────────────────────────────────────────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │   Load ScraperSources │
                    │   FROM MongoDB        │
                    │   { isActive: true }  │
                    └───────────────────────┘
                                ↓
        ┌───────────────────────┴───────────────────────┐
        ↓                                               ↓
┌──────────────────┐                      ┌──────────────────────┐
│ CHEERIO SCRAPERS │                      │ PLAYWRIGHT SCRAPERS  │
│  (2 scrapery)    │                      │  (13 scraperů)       │
└──────────────────┘                      └──────────────────────┘
        ↓                                               ↓
┌──────────────────┐                      ┌──────────────────────┐
│ HTTP GET Request │                      │ Launch Browser       │
│ → HTML Response  │                      │ Path: /pw-browsers/  │
│ → Cheerio Parse  │                      │ chromium-1217        │
└──────────────────┘                      └──────────────────────┘
        ↓                                               ↓
        ↓                                   ┌──────────────────────┐
        ↓                                   │ ✅ Browser EXISTS    │
        ↓                                   │ → Page Load          │
        ↓                                   │ → Execute JS         │
        ↓                                   │ → Parse HTML         │
        ↓                                   └──────────────────────┘
        ↓                                               ↓
        └───────────────────────┬───────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │ createPragueDate()    │
                    │ Prague Time → UTC     │
                    │ (Timezone fix)        │
                    └───────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │ MongoDB Insert        │
                    │ Collection: events    │
                    │ Dedup by hash         │
                    └───────────────────────┘
                                ↓
┌────────────────────────────────────────────────────────────────────┐
│  VÝSLEDEK: ✅ 510 UDÁLOSTÍ                                         │
│  • Cheerio: 2/2 = 31 událostí                                      │
│  • Playwright: 13/13 = 479 událostí                                │
│  • Timezone: ✅ Správný (10:00 místo 6:00)                         │
└────────────────────────────────────────────────────────────────────┘
```

---

## Produkční Prostředí (NEFUNGUJE ⚠️)

```
┌────────────────────────────────────────────────────────────────────┐
│                  PRODUCTION ENVIRONMENT                             │
│                     akcevysocina.cz                                 │
└────────────────────────────────────────────────────────────────────┘
                                ↓
┌────────────────────────────────────────────────────────────────────┐
│  TRIGGER: Automatický Scheduler                                     │
│  • Supervisor cron běží denně ve 02:00 UTC                         │
│  • Poslední běh: 16.04.2026 06:08                                  │
└────────────────────────────────────────────────────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │   Load ScraperSources │
                    │   FROM MongoDB        │
                    │   { isActive: true }  │
                    │   Result: 15 sources  │
                    └───────────────────────┘
                                ↓
        ┌───────────────────────┴───────────────────────┐
        ↓                                               ↓
┌──────────────────┐                      ┌──────────────────────┐
│ CHEERIO SCRAPERS │                      │ PLAYWRIGHT SCRAPERS  │
│  (2 scrapery)    │                      │  (13 scraperů)       │
└──────────────────┘                      └──────────────────────┘
        ↓                                               ↓
┌──────────────────┐                      ┌──────────────────────┐
│ HTTP GET Request │                      │ Launch Browser       │
│ → HTML Response  │                      │ Path: /pw-browsers/  │
│ → Cheerio Parse  │                      │ chromium-1217        │
│ → ✅ FUNGUJE     │                      └──────────────────────┘
└──────────────────┘                                  ↓
        ↓                                   ┌──────────────────────┐
        ↓                                   │ ❌ Browser NOT FOUND │
        ↓                                   │ Error: Executable    │
        ↓                                   │ doesn't exist at     │
        ↓                                   │ /pw-browsers/...     │
        ↓                                   └──────────────────────┘
        ↓                                               ↓
        ↓                                               ↓
        ↓                                   ┌──────────────────────┐
        ↓                                   │ ❌ SCRAPER FAILS     │
        ↓                                   │ lastStatus: "error"  │
        ↓                                   │ eventsFound: 0       │
        ↓                                   └──────────────────────┘
        ↓                                               ↓
        └───────────────────────┬───────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │ createPragueDate()    │
                    │ (jen pro Cheerio)     │
                    └───────────────────────┘
                                ↓
                    ┌───────────────────────┐
                    │ MongoDB Insert        │
                    │ (jen Cheerio data)    │
                    └───────────────────────┘
                                ↓
┌────────────────────────────────────────────────────────────────────┐
│  VÝSLEDEK: ⚠️ JEN 27 UDÁLOSTÍ                                      │
│  • Cheerio: 1/2 = 27 událostí ✅                                   │
│  • Playwright: 0/13 = 0 událostí ❌                                │
│  • Timezone: ✅ Správný (ale jen pro Cheerio)                      │
│                                                                    │
│  PROBLÉM: Chybí Playwright browsery!                              │
└────────────────────────────────────────────────────────────────────┘
```

---

## Datový Tok - Detail

```
┌─────────────────────────────────────────────────────────────────┐
│                     WEB SCRAPING PROCESS                         │
└─────────────────────────────────────────────────────────────────┘

1. NAČTENÍ ZDROJE
   ┌──────────────────────────────────────┐
   │ Scraper načte URL:                    │
   │ https://tic.muhb.cz/kalendar-akci/   │
   └──────────────────────────────────────┘
                   ↓

2. PARSOVÁNÍ STRÁNKY
   ┌──────────────────────────────────────┐
   │ Playwright/Cheerio načte HTML        │
   │ Najde elementy s událostmi:          │
   │   <div class="event">                │
   │     <h3>Koncert XYZ</h3>             │
   │     <time>19. 3. 2026 19:00</time>   │
   │     <span>Havlíčkův Brod</span>      │
   │   </div>                             │
   └──────────────────────────────────────┘
                   ↓

3. EXTRAKCE DAT
   ┌──────────────────────────────────────┐
   │ title: "Koncert XYZ"                 │
   │ dateString: "19. 3. 2026 19:00"      │
   │ city: "Havlíčkův Brod"               │
   │ venue: "TIC"                         │
   └──────────────────────────────────────┘
                   ↓

4. TIMEZONE KONVERZE ⭐ OPRAVA
   ┌──────────────────────────────────────┐
   │ createPragueDate(2026, 3, 19, 19, 0) │
   │                                      │
   │ PŘED opravou (špatně):               │
   │   new Date(2026, 2, 19, 19, 0)      │
   │   → Server v UTC vytvoří: 19:00 UTC │
   │   → Zobrazí: 21:00 CEST ❌          │
   │                                      │
   │ PO opravě (správně):                 │
   │   createPragueDate(2026, 3, 19, 19) │
   │   → Převede: 19:00 CEST → 17:00 UTC│
   │   → Uloží: 17:00 UTC                │
   │   → Zobrazí: 19:00 CEST ✅          │
   └──────────────────────────────────────┘
                   ↓

5. DEDUPLIKACE
   ┌──────────────────────────────────────┐
   │ hash = md5(title + date + venue)     │
   │ Zkontroluje jestli už existuje       │
   │ Pokud ano → Skip                     │
   │ Pokud ne → Insert                    │
   └──────────────────────────────────────┘
                   ↓

6. ULOŽENÍ DO MongoDB
   ┌──────────────────────────────────────┐
   │ {                                     │
   │   title: "Koncert XYZ",              │
   │   startAt: ISODate(                  │
   │     "2026-03-19T17:00:00.000Z"      │
   │   ),  // ← UTC!                      │
   │   city: "Havlíčkův Brod",            │
   │   ...                                │
   │ }                                     │
   └──────────────────────────────────────┘
                   ↓

7. ZOBRAZENÍ NA FRONTENDU
   ┌──────────────────────────────────────┐
   │ API vrátí: "2026-03-19T17:00:00Z"    │
   │ Frontend (date-fns):                 │
   │   format(new Date(startAt),          │
   │     'd. M. yyyy HH:mm',              │
   │     { locale: cs }                   │
   │   )                                  │
   │ Zobrazí: "19. 3. 2026 19:00" ✅     │
   └──────────────────────────────────────┘
```

---

## Porovnání: Preview vs Produkce - File System

```
PREVIEW ENVIRONMENT ✅
═══════════════════════════════════════════

/app/
├── scripts/
│   ├── run-scrapers.js              ✅ Existuje
│   ├── scraper-scheduler.sh         ✅ Existuje
│   └── setup-browsers.sh            ✅ Existuje
├── lib/
│   ├── scrapers/
│   │   ├── ticScraper.js           ✅ Používá createPragueDate()
│   │   ├── hdjScraper.js           ✅ Používá createPragueDate()
│   │   └── ...                     ✅ Všechny opravené
│   └── utils/
│       └── eventUtils.js            ✅ createPragueDate() funkce
└── pw-browsers/
    ├── chromium-1217/               ✅ EXISTUJE
    │   └── chrome-linux/
    │       └── chrome               ✅ 183 MB executable
    └── chromium_headless_shell-1217/ ✅ EXISTUJE
        └── chrome-linux/
            └── headless_shell       ✅ 107 MB executable

VÝSLEDEK: ✅ 510 UDÁLOSTÍ, 15/15 SCRAPERŮ


PRODUCTION ENVIRONMENT ❌
═══════════════════════════════════════════

/app/
├── scripts/
│   ├── run-scrapers.js              ✅ Existuje
│   ├── scraper-scheduler.sh         ✅ Existuje
│   └── setup-browsers.sh            ✅ Existuje (ale nebyl spuštěn)
├── lib/
│   ├── scrapers/
│   │   ├── ticScraper.js           ✅ Používá createPragueDate()
│   │   ├── hdjScraper.js           ✅ Používá createPragueDate()
│   │   └── ...                     ✅ Všechny opravené
│   └── utils/
│       └── eventUtils.js            ✅ createPragueDate() funkce
└── pw-browsers/
    ├── chromium-1217/               ❌ NEEXISTUJE!
    └── chromium_headless_shell-1217/ ❌ NEEXISTUJE!

VÝSLEDEK: ⚠️ JEN 27 UDÁLOSTÍ, 1/15 SCRAPERŮ
```

---

**Závěr:** Jediný rozdíl mezi preview a produkcí je **absence Playwright browserů** v `/pw-browsers/` na produkci!
