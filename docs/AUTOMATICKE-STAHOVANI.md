# Automatické Stahování Akcí

## Popis
Systém automaticky stahuje akce ze všech zdrojů každý den ve **2:00 ráno**.

## Jak to funguje

### 1. Scheduler Service
- Služba `scraper-scheduler` běží neustále přes supervisor
- Vypočítá čas do příští 2:00 a počká
- Ve 2:00 spustí script `/app/scripts/run-scrapers.js`

### 2. Scraper Script
Script `/app/scripts/run-scrapers.js`:
- Načte všechny aktivní zdroje z databáze
- Spustí každý scraper postupně (s 2s pauzou mezi nimi)
- Loguje výsledky pro každý zdroj
- Vytvoří kompletní summary na konci

## Logy

### Scheduler Log
```bash
tail -f /var/log/supervisor/scraper-scheduler.log
```

### Scraper Run Log
```bash
tail -f /var/log/scrapers.log
```

## Manuální Spuštění

### Spustit všechny scrapery hned
```bash
cd /app && node scripts/run-scrapers.js
```

### Spustit konkrétní scraper přes API
```bash
curl -X POST http://localhost:3000/api/admin/sources/{SOURCE_ID}/run \
  -H "Content-Type: application/json" \
  -u "admin:HESLO"
```

## Supervisor Management

### Zkontrolovat status
```bash
sudo supervisorctl status scraper-scheduler
```

### Restartovat scheduler
```bash
sudo supervisorctl restart scraper-scheduler
```

### Zastavit scheduler
```bash
sudo supervisorctl stop scraper-scheduler
```

### Spustit scheduler
```bash
sudo supervisorctl start scraper-scheduler
```

## Konfigurace

### Změnit čas spouštění
Upravit soubor `/app/scripts/scraper-scheduler.sh`:
```bash
# Změnit "02:00" na požadovaný čas
next_2am=$(date -d "tomorrow 02:00" +%s)
```

Pak restartovat:
```bash
sudo supervisorctl restart scraper-scheduler
```

### Přidat/Odebrat zdroje
Zdroje se spravují přes admin API endpoint `/api/admin/init`.
Scheduler automaticky použije všechny aktivní zdroje z databáze.

## Monitoring

### Kolik událostí bylo staženo při posledním běhu?
```bash
grep "Total events found" /var/log/scrapers.log | tail -1
```

### Které scrapery selhaly?
```bash
grep "❌ Failed" /var/log/scrapers.log | tail -20
```

### Kdy běžel scraper naposledy?
```bash
grep "Starting automatic scraper run" /var/log/scrapers.log | tail -1
```

## Troubleshooting

### Scheduler neběží
```bash
sudo supervisorctl status scraper-scheduler
# Pokud je STOPPED:
sudo supervisorctl start scraper-scheduler
```

### Scraper selhal
Zkontrolovat logy pro konkrétní error:
```bash
tail -100 /var/log/scrapers.log | grep -A 5 "❌"
```

### Test jednoho scraperu
```bash
# Získat ID zdroje
curl -s -u "admin:HESLO" http://localhost:3000/api/admin/sources | jq '.[] | {id, name}'

# Spustit konkrétní scraper
curl -X POST http://localhost:3000/api/admin/sources/{ID}/run \
  -u "admin:HESLO"
```
