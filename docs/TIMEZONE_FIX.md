# Jak opravit timezone problém na produkci

## Problém
Události se zobrazují s časovým posunem +2 hodiny (např. Pinocchio v 6:00 ráno místo 10:00).

## Řešení

### Metoda 1: Pomocí webové stránky (DOPORUČENO)

1. **Otevřete v prohlížeči:**
   ```
   https://events-vysocina.preview.emergentagent.com/fix-timezone.html
   ```

2. **Přihlaste se:**
   - Username: `admin`
   - Password: `Zizkov2Zizkov-` (nebo vaše admin heslo)

3. **Klikněte na "Spustit opravu timezone"**

4. **Počkejte 1-2 minuty** až se scrapery spustí

5. **Ověřte opravu** - otevřete nějakou událost a zkontrolujte čas

---

### Metoda 2: Pomocí API (pro pokročilé)

```bash
# Zavolejte API endpoint s Basic Auth
curl -X POST \
  https://events-vysocina.preview.emergentagent.com/api/admin/fix-timezone \
  -u admin:Zizkov2Zizkov- \
  -H "Content-Type: application/json"
```

---

### Metoda 3: Manuálně v MongoDB

Pokud máte přímý přístup k databázi:

```javascript
// 1. Připojte se k MongoDB
use akce-vysocina

// 2. Smažte všechny události
db.events.deleteMany({})

// 3. Spusťte scrapery
// (musí se spustit z terminálu serveru)
cd /app && node scripts/run-scrapers.js
```

---

## Co se stane při opravě?

1. ✅ Smaže všechny staré události s špatným timezone
2. ✅ Spustí prvních 5 scraperů s opraveným timezone:
   - FC Slovan HB
   - Horácké divadlo Jihlava  
   - MDKO Kino HB
   - GMVHB Havlíčkův Brod
   - MDKO Havlíčkův Brod
3. ✅ Zbylé scrapery se spustí při dalším automatickém běhu (denně ve 2:00)

## Ověření opravy

Po opravě zkontrolujte nějakou událost, například:
- Pinocchio by mělo být v **10:00** (ne 6:00)
- Koncerty večer by měly být kolem **19:00-20:00** (ne 21:00-22:00)

---

## Technické detaily

### Co bylo opraveno?
- Vytvořena funkce `createPragueDate()` v `/app/lib/utils/eventUtils.js`
- Aktualizováno všech 17 scraperů aby používaly tuto funkci
- Funkce automaticky převádí Prague time (CEST/CET) na UTC

### Příklad:
**Před opravou:**
- Scraper parsuje: "15. 4. 2026 10:00"
- Uloží do DB: `2026-04-15T10:00:00Z` (špatně!)
- Zobrazí uživateli: `12:00` (10:00 UTC + 2h = 12:00 CEST) ❌

**Po opravě:**
- Scraper parsuje: "15. 4. 2026 10:00" 
- Uloží do DB: `2026-04-15T08:00:00Z` (správně!)
- Zobrazí uživateli: `10:00` (08:00 UTC + 2h = 10:00 CEST) ✅

---

## Troubleshooting

### "Unauthorized" chyba
- Zkontrolujte, že používáte správné admin heslo
- Default: `admin` / `Zizkov2Zizkov-`

### Timeout chyba
- To je normální, scrapery běží na pozadí
- Zkontrolujte události za 2-3 minuty

### Stále vidím staré časy
- Refreshněte stránku (Ctrl+F5)
- Počkejte 1-2 minuty, pak znovu zkontrolujte
- Zkuste jiný browser nebo incognito režim

---

## Support

Pokud oprava nefunguje, kontaktujte vývojáře nebo zkuste:
1. Restartovat aplikaci
2. Zkontrolovat logy: `tail -f /var/log/supervisor/nextjs.out.log`
3. Manuálně smazat události v MongoDB a spustit scrapery znovu
