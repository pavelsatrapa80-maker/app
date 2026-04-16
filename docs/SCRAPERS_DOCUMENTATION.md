# 📘 Dokumentace Scraperů - Preview vs Produkce

## 🎯 Přehled

Aplikace Akce Vysočina používá **web scraping** pro automatické načítání událostí z různých regionálních webů.

---

## 🏗️ Architektura Scraperů

### **1. Typy Scraperů**

#### **A) Cheerio Scrapery** (2 scrapery)
- **Technologie:** Cheerio (lightweight HTML parser)
- **Browsery:** ❌ NEPOTŘEBUJÍ
- **Výhody:** Rychlé, nízká paměť, stabilní
- **Příklady:**
  - Běžecké závody Vysočina (`bezeckyZavodScraper.js`)
  - FC Slovan HB - Sportmap (`fcslovanhbScraper.js`)

**Datový tok:**
```
Web → HTTP Request → HTML Response → Cheerio Parser → MongoDB
```

#### **B) Playwright Scrapery** (13 scraperů)
- **Technologie:** Playwright (headless Chrome browser)
- **Browsery:** ✅ VYŽADUJÍ Chromium
- **Výhody:** Zvládají JavaScript, dynamický obsah
- **Nevýhody:** Pomalé, vysoká paměť, potřebují browsery
- **Příklady:**
  - TIC Havlíčkův Brod (`ticScraper.js`)
  - Horácké divadlo Jihlava (`hdjScraper.js`)
  - DoJihlavy.cz (`dojihlavyScraper.js`)
  - + dalších 10 scraperů

**Datový tok:**
```
Web → Playwright → Chromium Browser → Render JS → Parse HTML → MongoDB
```

---

## 📊 Srovnání: Preview vs Produkce

| Aspekt | Preview Environment | Production Environment |
|--------|-------------------|----------------------|
| **URL** | `events-vysocina.preview.emergentagent.com` | `akcevysocina.cz` |
| **Hostname** | `agent-env-e4ae0769-702e-4904-87e6-28c78b457638` | (Kubernetes pod) |
| **MongoDB** | `mongodb://localhost:27017` (lokální) | `mongodb://localhost:27017` (jiný server) |
| **Události** | ✅ 510 událostí | ⚠️ 27 událostí |
| **Playwright browsery** | ✅ Nainstalovány v `/pw-browsers/` | ❌ CHYBÍ |
| **Cheerio scrapery** | ✅ 2/2 funguje | ✅ 1/2 funguje |
| **Playwright scrapery** | ✅ 13/13 funguje | ❌ 0/13 funguje |
| **Timezone oprava** | ✅ Aktivní | ✅ Aktivní (ale nefunguje kvůli browserům) |

---

## 🔄 Datové Přenosy a Workflow

### **Workflow Scraping Procesu:**

```
┌─────────────────────────────────────────────────────────────┐
│  1. TRIGGER                                                  │
│     • Manuální: node scripts/run-scrapers.js                │
│     • Automatický: Supervisor cron (každý den 02:00 UTC)    │
│     • Admin UI: POST /api/admin/sources/:id/run             │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  2. NAČTENÍ SCRAPERŮ                                         │
│     • MongoDB: Kolekce 'scrapersources'                      │
│     • Filtr: { isActive: true }                              │
│     • Výsledek: 15 aktivních scraperů                        │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  3. PRO KAŽDÝ SCRAPER:                                       │
│                                                              │
│  A) Cheerio Scraper:                                         │
│     ┌──────────────────────────────────────────┐           │
│     │ Web → HTTP GET → HTML                     │           │
│     │ HTML → Cheerio Parse → Extract Data      │           │
│     │ Data → createPragueDate() → UTC Convert  │           │
│     │ UTC → MongoDB Insert                      │           │
│     │ Result: ✅ 27 events                      │           │
│     └──────────────────────────────────────────┘           │
│                                                              │
│  B) Playwright Scraper:                                      │
│     ┌──────────────────────────────────────────┐           │
│     │ Web → Playwright Launch Browser          │           │
│     │ Browser Path: /pw-browsers/chromium-1217 │           │
│     │                                           │           │
│     │ Preview: ✅ Browser exists → Scrape OK   │           │
│     │ Produkce: ❌ Browser missing → ERROR     │           │
│     │                                           │           │
│     │ IF Success:                               │           │
│     │   Page → Render JS → Parse → Extract     │           │
│     │   Data → createPragueDate() → UTC        │           │
│     │   UTC → MongoDB Insert                    │           │
│     │   Result: ✅ 50-100 events                │           │
│     │                                           │           │
│     │ IF Error:                                 │           │
│     │   Error: "Executable doesn't exist"      │           │
│     │   Result: ❌ 0 events                     │           │
│     └──────────────────────────────────────────┘           │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  4. UKLÁDÁNÍ DO DATABÁZE                                     │
│     • MongoDB Kolekce: 'events'                              │
│     • Deduplikace: Based on hash (title + date + venue)     │
│     • Timezone: createPragueDate() → UTC storage             │
│     • Indexy: startAt, city, category, slug                  │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  5. VÝSLEDEK                                                 │
│     • Preview: 510 událostí z 15 scraperů                    │
│     • Produkce: 27 událostí z 1 scraperu                     │
│     • Update: ScraperSource.lastRunAt, lastStatus            │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 Používané Skripty

### **1. Manuální Spuštění:**
```bash
# Spustí všechny aktivní scrapery
node scripts/run-scrapers.js

# Popis: 
# - Načte všechny aktivní scrapery z DB
# - Spustí je sekvenčně (ne paralelně)
# - Loguje výsledky do konzole
# - Ukládá statistiky do DB
```

**Umístění:** `/app/scripts/run-scrapers.js`  
**Používá:** Import jednotlivých scraperů z `/app/lib/scrapers/`

---

### **2. Automatický Scheduler:**
```bash
# Supervisor cron job
/app/scripts/scraper-scheduler.sh
```

**Konfigurace:**
- **Soubor:** `/etc/supervisor/conf.d/scraper-scheduler.conf`
- **Plán:** Každý den ve 02:00 UTC
- **Logika:** Kontroluje čas a spouští scrapery
- **Log:** `/var/log/supervisor/scraper-scheduler.log`

**Jak funguje:**
```bash
# scraper-scheduler.sh
while true; do
  current_hour=$(date +%H)
  if [ "$current_hour" == "02" ]; then
    cd /app && node scripts/run-scrapers.js
    # Čeká 1 hodinu aby se nespustil 2x
    sleep 3600
  fi
  # Kontroluje každých 5 minut
  sleep 300
done
```

---

### **3. Admin UI API:**
```bash
# Spuštění jednotlivého scraperu
POST /api/admin/sources/:id/run
Authorization: Basic admin:password

# Popis:
# - Spustí jen jeden konkrétní scraper
# - Okamžitý feedback v admin UI
# - Používá stejnou logiku jako run-scrapers.js
```

**Umístění:** `/app/app/api/[[...path]]/route.js` (řádek ~600)

---

### **4. Setup Skripty:**

#### **A) Browser Installation:**
```bash
/app/scripts/setup-browsers.sh

# Co dělá:
# 1. Zkontroluje jestli browsery existují
# 2. Pokud ne, spustí: npx playwright install chromium
# 3. Zkopíruje browsery z cache do /pw-browsers/
# 4. Ověří instalaci
```

#### **B) Event Copy (experimentální):**
```bash
/app/scripts/copy-events-to-production.js

# Poznámka: Nefunguje kvůli odděleným databázím
# Vyžaduje přístup k oběma MongoDB současně
```

---

## 🔍 Datové Struktury

### **ScraperSource Document:**
```javascript
{
  id: "uuid",
  name: "TIC Havlíčkův Brod",
  url: "https://tic.muhb.cz/kalendar-akci/",
  type: "PLAYWRIGHT" | "SCRAPER",
  city: "Havlíčkův Brod",
  isActive: true,
  lastRunAt: ISODate("2026-04-16T06:08:00Z"),
  lastStatus: "success" | "error",
  lastError: "Error message" | null,
  eventsFound: 50
}
```

### **Event Document:**
```javascript
{
  id: "uuid",
  title: "Pinocchio",
  slug: "pinocchio-15-04-2026-abc123",
  description: "Představení pro děti...",
  startAt: ISODate("2026-04-15T08:00:00.000Z"), // UTC!
  endAt: ISODate("2026-04-15T10:00:00.000Z"),   // UTC!
  isAllDay: false,
  venueName: "Horácké divadlo",
  city: "Jihlava",
  category: "kultura",
  sourceUrl: "https://www.hdj.cz/...",
  sourceName: "Horácké divadlo Jihlava",
  imageUrl: "https://...",
  status: "active",
  hash: "abc123def456", // Pro deduplikaci
  createdAt: ISODate(...),
  updatedAt: ISODate(...)
}
```

---

## 🐛 Proč Produkce Nefunguje

### **Root Cause:**

```
Playwright Scrapery → Potřebují Browser
                           ↓
Browser path: /pw-browsers/chromium-1217/chrome-headless-shell-linux64/chrome-headless-shell
                           ↓
Preview:  ✅ Soubor existuje → Scrapery fungují
Produkce: ❌ Soubor NEEXISTUJE → Scrapery selhávají
```

### **Technické Detaily:**

**Preview prostředí:**
```bash
$ ls -la /pw-browsers/chromium-1217/
drwxr-xr-x 3 root root    4096 Apr 15 23:28 chrome-linux
-rw-r--r-- 1 root root      20 Apr 15 23:28 INSTALLATION_COMPLETE

$ /pw-browsers/chromium-1217/chrome-linux/chrome --version
Chromium 147.0.7632.0
✅ Browser funguje
```

**Produkční prostředí:**
```bash
$ ls -la /pw-browsers/chromium-1217/
ls: cannot access '/pw-browsers/chromium-1217/': No such file or directory
❌ Browser chybí
```

### **Chybová Hlášení:**

**Na produkci:**
```javascript
{
  "error": "browserType.launch: Executable doesn't exist at /pw-browsers/chromium_headless_shell-1208/chrome-headless-shell-linux64/chrome-headless-shell",
  "status": "error"
}
```

**Poznámka:** Hledá build 1208, ale správný je 1217 (verze konfliktu).

---

## 🔧 Řešení pro Produkci

### **Krok 1: Nainstalovat Playwright Browsery**

```bash
# SSH nebo Kubernetes exec do produkčního podu
cd /app
npx playwright install chromium
```

**Výsledek:**
```
Downloading Chrome for Testing 147.0.7727.15 (playwright chromium v1217)
✅ chromium-1217 downloaded to /root/.cache/ms-playwright/chromium-1217
✅ chromium_headless_shell-1217 downloaded to /root/.cache/ms-playwright/chromium_headless_shell-1217
```

### **Krok 2: Zkopírovat do Správné Složky**

```bash
mkdir -p /pw-browsers
cp -r /root/.cache/ms-playwright/chromium-1217 /pw-browsers/
cp -r /root/.cache/ms-playwright/chromium_headless_shell-1217 /pw-browsers/
```

### **Krok 3: Ověřit**

```bash
ls -la /pw-browsers/chromium-1217/chrome-linux/chrome
# Měl by existovat a být executable

/pw-browsers/chromium-1217/chrome-linux/chrome --version
# Mělo by vrátit: Chromium 147.0.7632.0
```

### **Krok 4: Restart Aplikace**

```bash
sudo supervisorctl restart nextjs
```

### **Krok 5: Test Scraper**

```bash
curl -X POST https://akcevysocina.cz/api/admin/sources/SCRAPER_ID/run \
  -u admin:Zizkov2Zizkov-

# Mělo by vrátit:
{"success": true, "eventsFound": 50}
```

---

## 📊 Očekávané Výsledky Po Opravě

### **Před opravou:**
| Metrika | Preview | Produkce |
|---------|---------|----------|
| Události | 510 ✅ | 27 ⚠️ |
| Cheerio scrapery | 2/2 ✅ | 1/2 ✅ |
| Playwright scrapery | 13/13 ✅ | 0/13 ❌ |
| Timezone | Správný ✅ | Správný* ✅ |

*Timezone je správný v kódu, ale nefunguje protože scrapery nesběhnou

### **Po opravě:**
| Metrika | Preview | Produkce |
|---------|---------|----------|
| Události | 510 ✅ | **500+** ✅ |
| Cheerio scrapery | 2/2 ✅ | 2/2 ✅ |
| Playwright scrapery | 13/13 ✅ | **13/13** ✅ |
| Timezone | Správný ✅ | Správný ✅ |
| Auto-scrape | Funguje ✅ | **Funguje** ✅ |

---

## 📝 Environment Variables

```bash
# Kritické pro scrapery:
PLAYWRIGHT_BROWSERS_PATH=/pw-browsers
MONGO_URL=mongodb://localhost:27017

# Pro aplikaci:
NEXT_PUBLIC_BASE_URL=https://akcevysocina.cz
ADMIN_USER=admin
ADMIN_PASS=Zizkov2Zizkov-
```

---

## 🎯 Shrnutí

### **Co Funguje:**
- ✅ Kód scraperů (timezone oprava)
- ✅ Automatický scheduler
- ✅ Admin UI integrace
- ✅ MongoDB ukládání
- ✅ Cheerio scrapery (vždy)

### **Co Nefunguje na Produkci:**
- ❌ Playwright browsery (chybí)
- ❌ 13 z 15 scraperů (kvůli browserům)
- ❌ Automatický denní scrape (částečně)

### **Řešení:**
1. Nainstalovat browsery na produkci
2. Zkopírovat do `/pw-browsers/`
3. Restart aplikace
4. ✅ Vše bude fungovat

---

**Dokumentace vytvořena:** 16. dubna 2026  
**Verze:** 1.0  
**Autor:** Development Team
