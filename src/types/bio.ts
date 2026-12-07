export interface CvEntry {
  id: string;
  year: string;
  title: string;
  organization: string;
  note: string;
}

export interface CvCategory {
  id: string;
  label: string;
  englishLabel: string;
  entries: CvEntry[];
}

export interface BioProfile {
  koreanName: string;
  englishName: string;
  birthYear: string;
  basedIn: string;
  medium: string;
  bioKorean: string;
  bioEnglish: string;
}

export interface ArtistBioData {
  profile: BioProfile;
  cvCategories: CvCategory[];
  updatedAt: string | null;
}

export interface CvCategoryFieldHints {
  yearPlaceholder: string;
  titlePlaceholder: string;
  organizationPlaceholder: string;
  notePlaceholder: string;
  titleFieldLabel: string;
  orgFieldLabel: string;
}

const DEFAULT_HINTS_BY_ID: Record<string, CvCategoryFieldHints> = {
  education: {
    yearPlaceholder: '예: 2022',
    titlePlaceholder: '예: 서양화과 석사 졸업 (MFA)',
    organizationPlaceholder: '예: 홍익대학교 대학원, 서울',
    notePlaceholder: '세부 전공 또는 비고 (선택)',
    titleFieldLabel: '전공 · 학위',
    orgFieldLabel: '학교 · 지역',
  },
  soloExhibitions: {
    yearPlaceholder: '예: 2025',
    titlePlaceholder: '예: 전시 제목',
    organizationPlaceholder: '예: 갤러리명, 서울',
    notePlaceholder: '전시 기획·후원 등 비고 (선택)',
    titleFieldLabel: '전시명',
    orgFieldLabel: '장소 · 도시',
  },
  groupExhibitions: {
    yearPlaceholder: '예: 2024',
    titlePlaceholder: '예: 기획전 / 단체전 제목',
    organizationPlaceholder: '예: 미술관·공간명, 도시',
    notePlaceholder: '참여 섹션 또는 비고 (선택)',
    titleFieldLabel: '전시명',
    orgFieldLabel: '장소 · 도시',
  },
  residencies: {
    yearPlaceholder: '예: 2024',
    titlePlaceholder: '예: 레지던시 프로그램명 / 기수',
    organizationPlaceholder: '예: 운영 기관, 도시/국가',
    notePlaceholder: '체류 기간 또는 비고 (선택)',
    titleFieldLabel: '프로그램명',
    orgFieldLabel: '기관 · 지역',
  },
  collections: {
    yearPlaceholder: '예: 2025',
    titlePlaceholder: '예: 소장 기관 또는 컬렉션명',
    organizationPlaceholder: '예: 도시 / 국가',
    notePlaceholder: '소장 작품명 (선택)',
    titleFieldLabel: '소장처',
    orgFieldLabel: '지역',
  },
};

export function getCategoryFieldHints(category: CvCategory): CvCategoryFieldHints {
  if (DEFAULT_HINTS_BY_ID[category.id]) {
    return DEFAULT_HINTS_BY_ID[category.id];
  }
  return {
    yearPlaceholder: '예: 2025',
    titlePlaceholder: `${category.label || '항목'} 제목 또는 내용`,
    organizationPlaceholder: '기관 · 장소 · 도시',
    notePlaceholder: '세부 비고 (선택)',
    titleFieldLabel: '제목 · 내용',
    orgFieldLabel: '기관 · 장소',
  };
}

const STORAGE_KEY = 'leetaeyong_portfolio_bio_v1';

export function createEntryId(prefix = 'cv'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultCvCategories(): CvCategory[] {
  return [
    { id: 'education', label: '학력', englishLabel: 'Education', entries: [] },
    { id: 'soloExhibitions', label: '개인전', englishLabel: 'Solo Exhibitions', entries: [] },
    { id: 'groupExhibitions', label: '단체전', englishLabel: 'Group Exhibitions', entries: [] },
    { id: 'residencies', label: '레지던시', englishLabel: 'Residencies', entries: [] },
    { id: 'collections', label: '작품소장', englishLabel: 'Collections', entries: [] },
  ];
}

export function createEmptyBioData(): ArtistBioData {
  return {
    profile: {
      koreanName: '이태용',
      englishName: 'LEE TAE YONG',
      birthYear: '',
      basedIn: '',
      medium: '',
      bioKorean: '',
      bioEnglish: '',
    },
    cvCategories: createDefaultCvCategories(),
    updatedAt: null,
  };
}

function sanitizeEntries(raw: unknown): CvEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      id: typeof obj.id === 'string' ? obj.id : createEntryId('entry'),
      year: typeof obj.year === 'string' ? obj.year : '',
      title: typeof obj.title === 'string' ? obj.title : '',
      organization: typeof obj.organization === 'string' ? obj.organization : '',
      note: typeof obj.note === 'string' ? obj.note : '',
    };
  });
}

export function loadBioData(): ArtistBioData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyBioData();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const base = createEmptyBioData();

    const parsedProfile =
      parsed.profile && typeof parsed.profile === 'object'
        ? (parsed.profile as Partial<BioProfile>)
        : {};

    let cvCategories: CvCategory[];

    if (Array.isArray(parsed.cvCategories)) {
      cvCategories = parsed.cvCategories
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => ({
          id: typeof c.id === 'string' ? c.id : createEntryId('cat'),
          label: typeof c.label === 'string' ? c.label : '',
          englishLabel: typeof c.englishLabel === 'string' ? c.englishLabel : '',
          entries: sanitizeEntries(c.entries),
        }));
    } else if (parsed.cv && typeof parsed.cv === 'object') {
      // Seamless migration from fixed 5-category record format
      const legacyCv = parsed.cv as Record<string, unknown>;
      cvCategories = createDefaultCvCategories().map((cat) => ({
        ...cat,
        entries: sanitizeEntries(legacyCv[cat.id]),
      }));
    } else {
      cvCategories = createDefaultCvCategories();
    }

    return {
      profile: {
        ...base.profile,
        ...parsedProfile,
      },
      cvCategories,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createEmptyBioData();
  }
}

export function saveBioData(data: ArtistBioData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}
