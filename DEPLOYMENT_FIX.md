# 🚀 Deployment Instructions - Playwright Browser Fix

## ⚠️ KRITICKÝ PROBLÉM NA PRODUKCI

**Symptom:** Většina scraperů selhává s chybou:
```
browserType.launch: Executable doesn't exist at /pw-browsers/chromium_headless_shell-1208/
```

**Důvod:** Playwright browsery nejsou nainstalovány na produkčním serveru

**Důsledek:** Pouze 1 z 14 scraperů funguje → málo událostí v databázi

---

## ✅ ŘEŠENÍ

### Možnost 1: Manuální instalace na produkci (SSH)

Pokud máte SSH přístup k produkčnímu serveru:

```bash
# Připojte se k produkci
ssh user@prod-server

# Přejděte do app složky
cd /app

# Nainstalujte Playwright browsery
npx playwright install chromium --with-deps

# Restartujte aplikaci
sudo supervisorctl restart nextjs

# Ověřte
tail -f /var/log/supervisor/nextjs.out.log
```

### Možnost 2: Pomocí instalačního skriptu

```bash
# Na produkčním serveru spusťte:
cd /app
./scripts/install-browsers.sh
```

### Možnost 3: Redeployment

Nasaďte aplikaci znovu - deployment proces by měl automaticky nainstalovat browsery.

---

## 🔍 OVĚŘENÍ

Po instalaci browserů spusťte scrapery:

```bash
# Přes admin UI:
https://akcevysocina.cz/admin

# Nebo přes API:
curl -X POST https://akcevysocina.cz/api/admin/sources/SCRAPER_ID/run \
  -u admin:Zizkov2Zizkov-
```

**Očekávaný výsledek:**
- ✅ Scrapery běží bez chyb
- ✅ 500+ událostí v databázi
- ✅ Události viditelné na https://akcevysocina.cz/

---

## 📋 ENVIRONMENT VARIABLE

Ujistěte se, že máte nastavenou:
```bash
PLAYWRIGHT_BROWSERS_PATH=/pw-browsers
```

---

## 🎯 TIMEZONE OPRAVA

**Status:** ✅ DOKONČENO

Všechny scrapery používají `createPragueDate()` funkci která správně převádí Prague timezone na UTC.

Po instalaci browserů a spuštění scraperů budou všechny časy správné:
- ✅ 10:00 místo 6:00
- ✅ 19:00 místo 21:00

---

## 📞 SUPPORT

Pokud problém přetrvává:
1. Zkontrolujte logy: `tail -f /var/log/supervisor/nextjs.out.log`
2. Ověřte že browsery jsou nainstalovány: `ls -la /pw-browsers/`
3. Zkuste restart: `sudo supervisorctl restart nextjs`
