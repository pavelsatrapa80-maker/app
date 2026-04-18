# 📋 IMPLEMENTACE JSON-LD (Schema.org) - HYBRID PŘÍSTUP

## ✅ STAV: IMPLEMENTOVÁNO PRO TESTOVACÍ AKCI

**Datum implementace:** 18. dubna 2026  
**Testovací akce:** "DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ"  
**URL:** `https://akcevysocina.cz/akce/detsky-sportovni-den-nf-fotbal-pomaha`

---

## 🎯 STRATEGIE: HYBRID PŘÍSTUP

Kombinace **Anti Zero-Click** + **JSON-LD Event Schema**

### ✅ Co zachováváme (Anti Zero-Click):
- `max-snippet: 50` v robots meta tagu
- Teaser meta descriptions
- Omezené informace v JSON-LD

### ✅ Co přidáváme (JSON-LD):
- Event Schema.org pro lepší viditelnost v SERPu
- Rich snippets s základními informacemi
- **TEASER description** (ne plný obsah!)

**Výsledek:** Google zobrazí datum, místo, cenu, ALE harmonogram/detaily zůstávají na webu → uživatel MUSÍ kliknout 🎯

---

## 📊 IMPLEMENTOVANÉ JSON-LD SCHEMA

### Struktura pro akci "DĚTSKÝ SPORTOVNÍ DEN":

```json
{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ",
  "startDate": "2026-05-01T06:00:00+02:00",
  "endDate": "2026-05-01T10:00:00+02:00",
  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
  "eventStatus": "https://schema.org/EventScheduled",
  "location": {
    "@type": "Place",
    "name": "Areál Psychiatrické nemocnice",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Havlíčkův Brod",
      "addressRegion": "Vysočina",
      "addressCountry": "CZ"
    }
  },
  "image": [
    "https://images.unsplash.com/photo-1517164850305-99a3e65bb47e?w=800"
  ],
  "description": "Zúčastněte se akce DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ v městě Havlíčkův Brod. Místo konání: Areál Psychiatrické nemocnice. Kompletní program, harmonogram a detaily akce najdete na Akce Vysočina.",
  "offers": {
    "@type": "Offer",
    "url": "https://akcevysocina.cz/akce/detsky-sportovni-den-nf-fotbal-pomaha",
    "price": "0",
    "priceCurrency": "CZK",
    "availability": "https://schema.org/InStock"
  }
}
```

---

## 🔧 TECHNICKÁ IMPLEMENTACE

### Soubor: `/app/app/akce/[slug]/page.js`

**Funkce:** `generateJsonLdSchema(eventData)`

**Klíčové vlastnosti:**

1. **Automatická detekce časového pásma:**
   - Duben-Září: `+02:00` (letní čas)
   - Říjen-Březen: `+01:00` (zimní čas)

2. **Auto-detekce ceny:**
   - Kategorie `pro-deti` → `price: "0"` (zdarma)
   - Název obsahuje "charitativní" → `price: "0"`
   - Název obsahuje "dětský" → `price: "0"`
   - Ostatní → `price: "N/A"`

3. **Teaser description:**
   ```javascript
   `Zúčastněte se akce ${title} v městě ${city}. 
    Místo konání: ${venueName}. 
    Kompletní program, harmonogram a detaily akce najdete na Akce Vysočina.`
   ```
   ⚠️ **DŮLEŽITÉ:** Description NEOBSAHUJE plný text z plakátu! Láká k prokliku.

4. **Fallback obrázek:**
   - Pokud akce nemá `imageUrl` → použije se `https://akcevysocina.cz/og-image.png`

5. **Validace endDate:**
   - Přidává se pouze pokud existuje a není stejný jako startDate

---

## 🎯 AKTIVAČNÍ PODMÍNKA (TESTOVACÍ REŽIM)

**Momentálně aktivní POUZE pro:**
```javascript
if (data.title && data.title.toUpperCase().includes('DĚTSKÝ SPORTOVNÍ DEN')) {
  generateJsonLdSchema(data);
}
```

### 🔄 Pro rozšíření na všechny akce:

**Varianta A:** Odstranit podmínku (aplikovat na všechny akce)
```javascript
// Změnit v useEffect (řádek ~85):
generateJsonLdSchema(data); // Bez podmínky
```

**Varianta B:** Přidat switch podle kategorie
```javascript
const enabledCategories = ['pro-deti', 'sport', 'kultura'];
if (enabledCategories.includes(data.category)) {
  generateJsonLdSchema(data);
}
```

**Varianta C:** Admin dashboard toggle
- Přidat pole `enableJsonLd: boolean` do Event modelu
- Generovat JSON-LD pouze pokud `event.enableJsonLd === true`

---

## ✅ VALIDACE

### 1. Google Rich Results Test
**URL:** https://search.google.com/test/rich-results

**Postup:**
1. Otevřít URL detailu akce
2. View Page Source (Ctrl+U)
3. Zkopírovat celý HTML kód
4. Vložit do Google Rich Results Test
5. Ověřit: 0 chyb, 0 varování ✅

### 2. Schema.org Validator
**URL:** https://validator.schema.org/

**Postup:**
1. Zkopírovat pouze JSON-LD blok (bez `<script>` tagů)
2. Vložit do validátoru
3. Ověřit: Valid ✅

### 3. Kontrola v prohlížeči
```javascript
// Console příkaz:
document.querySelector('script[type="application/ld+json"]').textContent
```

---

## 📊 OČEKÁVANÉ VÝSLEDKY V GOOGLE

### Rich Snippet bude obsahovat:
- ✅ **Název akce** (velký tučný nadpis)
- ✅ **Datum a čas** (ikona kalendáře)
- ✅ **Místo konání** (ikona lokace)
- ✅ **Cena** (zelený badge "Zdarma" pro price: 0)
- ✅ **Obrázek** (thumbnail akce)
- ⚠️ **Description** (zkrácený teaser → nutí kliknout)

### Rich Snippet NEBUDE obsahovat:
- ❌ Kompletní harmonogram (je na webu)
- ❌ Detailní popis programu (je na webu)
- ❌ Kontaktní údaje pořadatele (jsou na webu)

**→ Uživatel musí kliknout pro získání detailů = HYBRID strategie úspěšná! 🎯**

---

## 🚀 DALŠÍ KROKY

### 1. Testování (1-2 týdny)
- Monitorovat Google Search Console
- Sledovat CTR (click-through rate)
- Porovnat s akcemi BEZ JSON-LD

### 2. Rozhodnutí
**Pokud CTR zůstane vysoký (>5%):**
→ Rozšířit JSON-LD na všechny akce ✅

**Pokud CTR klesne (<3%):**
→ Vrátit se k Anti Zero-Click bez JSON-LD ❌

### 3. Optimalizace
- A/B testování různých teaser descriptions
- Testování různých image sizes
- Sledování conversion rate

---

## 📝 POZNÁMKY PRO VÝVOJÁŘE

### Přidání další akce s JSON-LD:
```javascript
// V useEffect, změnit podmínku:
if (
  data.title.toUpperCase().includes('DĚTSKÝ SPORTOVNÍ DEN') ||
  data.title.toUpperCase().includes('NÁZEV DALŠÍ AKCE')
) {
  generateJsonLdSchema(data);
}
```

### Debugging:
```javascript
// V browser console se zobrazí:
// ✅ JSON-LD Schema vygenerováno (HYBRID režim - teaser) {...}
```

### Odstranění starého JSON-LD:
- ✅ HOTOVO: Statický JSON-LD blok byl odstraněn (řádky 520-552)
- ✅ Nyní pouze 1 dynamický JSON-LD generovaný v `useEffect`

---

## 🎯 SHRNUTÍ

✅ **Implementováno:** JSON-LD Event Schema s hybrid přístupem  
✅ **Testovací akce:** "DĚTSKÝ SPORTOVNÍ DEN S NF FOTBAL POMÁHÁ"  
✅ **Zachováno:** Anti Zero-Click strategie (teaser descriptions)  
✅ **Přidáno:** Rich snippets pro lepší viditelnost  
✅ **Výsledek:** Best of both worlds! 🎉

---

**Autor:** AI Agent  
**Datum:** 18. dubna 2026  
**Verze:** 1.0 (Testovací implementace)
