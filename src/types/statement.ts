export interface StatementEntry {
  id: string;
  year: string;
  title: string;
  author: string;
  context: string;
  body: string;
}

export interface StatementCategory {
  id: string;
  name: string;
  englishName: string;
  entries: StatementEntry[];
}

export interface ArtistStatementData {
  categories: StatementCategory[];
  updatedAt: string | null;
}

const STORAGE_KEY = 'leetaeyong_portfolio_statement_v1';

export function createStatementId(prefix = 'st'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultStatementData(): ArtistStatementData {
  return {
    categories: [
      {
        id: 'cat_artist_note',
        name: '작가노트',
        englishName: 'Artist Note',
        entries: [],
      },
      {
        id: 'cat_critique',
        name: '비평글',
        englishName: 'Critical Essays',
        entries: [],
      },
      {
        id: 'cat_preface',
        name: '전시서문',
        englishName: 'Exhibition Texts',
        entries: [],
      },
    ],
    updatedAt: null,
  };
}

export function loadStatementData(): ArtistStatementData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStatementData();
    const parsed = JSON.parse(raw) as Partial<ArtistStatementData>;
    if (!Array.isArray(parsed.categories)) {
      return createDefaultStatementData();
    }
    const sanitizedCategories: StatementCategory[] = parsed.categories
      .filter((c): c is StatementCategory => Boolean(c && typeof c.id === 'string'))
      .map((c) => ({
        id: c.id,
        name: typeof c.name === 'string' ? c.name : '',
        englishName: typeof c.englishName === 'string' ? c.englishName : '',
        entries: Array.isArray(c.entries)
          ? c.entries.map((e) => ({
              id: typeof e.id === 'string' ? e.id : createStatementId('entry'),
              year: typeof e.year === 'string' ? e.year : '',
              title: typeof e.title === 'string' ? e.title : '',
              author: typeof e.author === 'string' ? e.author : '',
              context: typeof e.context === 'string' ? e.context : '',
              body: typeof e.body === 'string' ? e.body : '',
            }))
          : [],
      }));

    return {
      categories: sanitizedCategories,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createDefaultStatementData();
  }
}

export function saveStatementData(data: ArtistStatementData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
