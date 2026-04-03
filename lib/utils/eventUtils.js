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
