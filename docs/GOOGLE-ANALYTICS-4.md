# Google Analytics 4 - Dokumentace integrace

## 📊 Přehled

Google Analytics 4 je úspěšně integrováno do aplikace Akce Vysočina.

**Measurement ID:** `G-DPPBJQZY7X`

---

## 🎯 Co se trackuje

### Automatické tracking (Enhanced Measurement)
GA4 automaticky sleduje:
- ✅ **Page views** - zobrazení stránek
- ✅ **Scrolling** - procenta scrollování (25%, 50%, 75%, 90%)
- ✅ **Outbound clicks** - kliknutí na externí odkazy
- ✅ **Site search** - vyhledávání na webu
- ✅ **Video engagement** - interakce s videi
- ✅ **File downloads** - stahování souborů

### Custom tracking (implementováno)
Vlastní události pro specifické akce:

#### 1. **filter_interaction**
Když uživatel klikne na filtr města nebo kategorie
```javascript
Parameters:
- filter_type: 'city' nebo 'category'
- filter_value: název města/kategorie (např. 'Jihlava', 'hudba')
```

#### 2. **search**
Když uživatel vyhledává akce
```javascript
Parameters:
- search_term: hledaný text
```

#### 3. **feedback_submit**
Když uživatel odešle zpětnou vazbu
```javascript
Parameters:
- feedback_type: 'event_issue' nebo 'general_feedback'
- has_email: 'yes' nebo 'no'
```

#### 4. **report_issue**
Když uživatel nahlásí problém u akce
```javascript
Parameters:
- issue_type: 'wrong_date', 'wrong_location', 'cancelled', 'other'
- event_slug: slug akce
```

---

## 📁 Implementované soubory

### 1. `/app/app/layout.js`
- Načítá GA4 gtag.js script
- Inicializuje tracking s Measurement ID
- Strategy: `afterInteractive` pro optimální výkon

### 2. `/app/lib/utils/ga4.js` (NOVÝ)
Helper funkce pro GA4 tracking:
- `ga4Event()` - obecná funkce pro odesílání eventů
- `ga4PageView()` - tracking page views
- `ga4EventView()` - tracking zobrazení detailu akce
- `ga4Search()` - tracking vyhledávání
- `ga4FilterUse()` - tracking použití filtrů
- `ga4FeedbackSubmit()` - tracking odeslání feedbacku
- `ga4ReportIssue()` - tracking nahlášení problému
- `ga4OutboundLink()` - tracking externích odkazů

### 3. `/app/lib/utils/analytics.js`
Integrováno s existujícím tracking systémem:
- `trackSearch()` - nyní posílá i do GA4
- `trackFilterUse()` - nyní posílá i do GA4

### 4. `/app/components/FeedbackModal.js`
- Trackuje odeslání feedbacku do GA4
- Trackuje nahlášení problému u akce

---

## 🔍 Jak ověřit, že tracking funguje

### Realtime Report (doporučeno)
1. Otevřete [Google Analytics](https://analytics.google.com)
2. Vyberte property "Akce Vysočina Web"
3. Přejděte na **Reports → Realtime**
4. Otevřete web v prohlížeči
5. **Do 30 sekund** by se měla objevit vaše návštěva!

### Co uvidíte v Realtime:
- 👥 **Users by...** - počet aktivních uživatelů
- 📄 **Views by Page title and screen name** - které stránky navštěvují
- 🎯 **Event count by Event name** - které události se dějí
- 🌍 **Users by Country** - odkud návštěvníci přichází

### Debug Mode (pro vývoj)
V konzoli prohlížeče můžete vidět:
```javascript
console.log(window.dataLayer); // Všechny odesláné události
```

---

## 📊 Reporty v GA4

### Základní reporty (k dispozici ihned)
1. **Realtime** - živá data (poslední 30 minut)
2. **User Acquisition** - odkud přichází návštěvníci
3. **Engagement** - jak dlouho zůstávají, kolik stránek navštíví
4. **Demographics** - věk, pohlaví, zájmy
5. **Tech** - zařízení, prohlížeče, OS

### Custom reporty (můžete vytvořit)
- Top města podle použití filtrů
- Nejčastější vyhledávání
- Konverzní funnel: Homepage → Filtr → Detail akce
- Nahlášené problémy podle typu

---

## 🔄 Změna URL (později)

Když budete mít production URL:

1. **Přejděte do GA4:**
   - Admin → Data Streams
   - Klikněte na "Akce Vysočina - Web"

2. **Změňte URL:**
   - Klikněte na ✏️ u "Stream URL"
   - Změňte: `http://localhost:3000` → `https://akce-vysocina.cz`
   - Uložte

3. **Measurement ID zůstane stejné!**
   - Nemusíte měnit nic v kódu
   - Tracking automaticky funguje na nové URL

---

## 🎯 Best Practices

### 1. Pravidelně kontrolujte data
- Minimálně 1× týdně zkontrolujte základní metriky
- Sledujte trendy v návštěvnosti
- Identifikujte populární akce a kategorie

### 2. Využívejte Custom Events
- Data o filtrech vám řeknou, které město je nejpopulárnější
- Data o search vám ukážou, co lidé hledají (můžete přidat nové zdroje)
- Data o nahlášených problémech vám pomohou zlepšit kvalitu dat

### 3. Nastavte Conversion Events
V GA4 můžete označit události jako "conversions":
- `view_item` - zobrazení detailu akce (= úspěch!)
- `feedback_submit` - uživatel se zapojil
- `search` - aktivní hledání

### 4. Vytvořte Audiences
Segmentujte uživatele podle chování:
- "Power users" - návštěvníci s 5+ page views
- "Mobile users" - pouze mobilní návštěvníci
- "Jihlava fans" - uživatelé filtrující Jihlavu

---

## 🔒 Ochrana soukromí

### Co GA4 sleduje:
- Anonymizované návštěvy (bez osobních údajů)
- IP adresy jsou automaticky anonymizované
- Cookies pro rozpoznání opakovaných návštěv

### GDPR compliance:
- GA4 je GDPR compliant
- Není nutný cookie consent banner pro základní analytics
- Pokud budete chtít remarketingové funkce, budete potřebovat consent

---

## 🆘 Řešení problémů

### Data se neobjevují v GA4
1. **Zkontrolujte Measurement ID**
   - V layout.js: `G-DPPBJQZY7X`
   - V GA4 Admin: stejné ID

2. **Zkontrolujte konzoli prohlížeče**
   ```javascript
   console.log(typeof window.gtag); // mělo by být 'function'
   console.log(window.dataLayer); // mělo by obsahovat data
   ```

3. **Počkejte 24-48 hodin**
   - Některé reporty se aktualizují s zpožděním
   - Realtime report je vždy okamžitý

### Tracking nefunguje na production
- Zkontrolujte, že URL v GA4 odpovídá production URL
- Zkontrolujte, že není blokován ad-blockerem
- Zkontrolujte network tab v dev tools (volání na googletagmanager.com)

---

## 📞 Podpora

**Google Analytics Help Center:**
https://support.google.com/analytics/

**GA4 Documentation:**
https://developers.google.com/analytics/devguides/collection/ga4

---

✅ **GA4 je plně funkční a připraveno trackovat data!**
