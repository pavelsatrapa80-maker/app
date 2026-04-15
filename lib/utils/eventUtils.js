import crypto from 'crypto';
import slugify from 'slugify';
import { format } from 'date-fns';
import { cs } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';

// Generování slugu s podporou pro kolize
export function generateSlug(title, startAt, hash = null) {
  const base = slugify(title, {
    lower: true,
    strict: true,
    locale: 'cs',
    remove: /[*+~.()''"!:@]/g,
  }).slice(0, 60);
  
  const datePart = format(new Date(startAt), 'dd-MM-yyyy');
  
  // Základní slug
  let slug = `${base}-${datePart}`;
  
  // Pokud je poskytnut hash, přidej unikátní suffix pro prevenci kolizí
  if (hash) {
    const suffix = hash.substring(0, 6);
    slug = `${slug}-${suffix}`;
  }
  
  return slug;
}

// Deduplication hash
export function eventHash(title, startAt, venue = '') {
  const normalize = (s) => s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  
  const key = `${normalize(title)}|${format(new Date(startAt), 'yyyy-MM-dd')}|${normalize(venue)}`;
  return crypto.createHash('sha256').update(key).digest('hex');
}

// Generování UUID
export function generateId() {
  return uuidv4();
}

/**
 * Vytvoří Date objekt pro Prague timezone (Europe/Prague)
 * Řeší problém timezone offsetu - server běží v UTC, ale události jsou v Prague time
 * 
 * @param {number} year - Rok (např. 2026)
 * @param {number} month - Měsíc (1-12, NE 0-11!)
 * @param {number} day - Den (1-31)
 * @param {number} hour - Hodina (0-23), výchozí 0
 * @param {number} minute - Minuta (0-59), výchozí 0
 * @returns {Date} Date objekt s správným UTC časem odpovídajícím Prague timezone
 */
export function createPragueDate(year, month, day, hour = 0, minute = 0) {
  // Vytvoř ISO string ve formátu: YYYY-MM-DDTHH:mm:ss
  const isoDatePart = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const isoTimePart = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`;
  
  // Určit offset pro Prague timezone (CET = +01:00, CEST = +02:00)
  // Jednoduchý způsob: Vytvoříme dočasný Date v UTC a zjistíme offset pro Prague
  const tempDate = new Date(`${isoDatePart}T${isoTimePart}Z`);
  const pragueOffset = getPragueOffset(tempDate);
  
  // Vytvoř finální ISO string s Prague timezone offsetem
  const offsetStr = pragueOffset >= 0 
    ? `+${String(Math.floor(pragueOffset)).padStart(2, '0')}:00`
    : `-${String(Math.floor(Math.abs(pragueOffset))).padStart(2, '0')}:00`;
  
  const isoString = `${isoDatePart}T${isoTimePart}${offsetStr}`;
  return new Date(isoString);
}

/**
 * Získá timezone offset pro Prague v daném datu
 * @param {Date} date - Datum pro zjištění offsetu
 * @returns {number} Offset v hodinách (+1 pro CET, +2 pro CEST)
 */
function getPragueOffset(date) {
  // Prague je UTC+1 v zimě (CET) a UTC+2 v létě (CEST)
  // Letní čas začíná poslední neděle v březnu, končí poslední neděle v říjnu
  
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth(); // 0-11
  const day = date.getUTCDate();
  
  // Zjednodušená logika: březen-říjen = +2, jinak +1
  // Pro přesnější detekci bychom potřebovali den v týdnu
  if (month > 2 && month < 9) {
    // Duben - září = určitě letní čas
    return 2;
  } else if (month === 2) {
    // Březen - záleží na dni (poslední neděle)
    // Aproximace: od 25. března je letní čas
    return day >= 25 ? 2 : 1;
  } else if (month === 9) {
    // Říjen - záleží na dni (poslední neděle)
    // Aproximace: do 25. října je letní čas
    return day <= 25 ? 2 : 1;
  } else {
    // Listopad - únor = zimní čas
    return 1;
  }
}

// Mapování kategorií z TIC na naše kategorie
export function mapCategory(ticCategory) {
  const mapping = {
    'Hudba': 'hudba',
    'Divadlo': 'divadlo',
    'Sport': 'sport',
    'Vzdělávací': 'vzdělání',
    'Pro rodiny': 'pro-deti',
    'Výstava': 'kultura',
    'Kino': 'kultura',
    'Festivaly': 'kultura',
    'Gastro': 'gastro',
    'Nenechte si ujít': 'kultura',
    'Ostatní akce': 'ostatní',
  };
  
  return mapping[ticCategory] || 'ostatní';
}

// Barevné kódování kategorií pro FullCalendar
export const CATEGORY_COLORS = {
  'hudba': '#3B8BD4',
  'sport': '#1D9E75',
  'kultura': '#7F77DD',
  'divadlo': '#D85A30',
  'vzdělání': '#BA7517',
  'pro-deti': '#D4537E',
  'komunita': '#639922',
  'gastro': '#888780',
  'plesy': '#E63946',
  'zabava': '#F77F00',
  'ostatní': '#5F5E5A',
};
