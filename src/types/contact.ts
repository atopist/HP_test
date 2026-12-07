export interface ContactDetailItem {
  id: string;
  label: string;
  value: string;
  href: string;
  note: string;
}

export interface ArtistContactData {
  introNote: string;
  items: ContactDetailItem[];
  updatedAt: string | null;
}

const STORAGE_KEY = 'leetaeyong_portfolio_contact_v1';

export function createContactId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ct_${crypto.randomUUID()}`;
  }
  return `ct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultContactData(): ArtistContactData {
  return {
    introNote: '',
    items: [
      { id: 'ct_tel', label: 'Tel', value: '', href: '', note: '' },
      { id: 'ct_email', label: 'Email', value: '', href: '', note: '' },
      { id: 'ct_sns', label: 'SNS', value: '', href: '', note: '' },
    ],
    updatedAt: null,
  };
}

export function loadContactData(): ArtistContactData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultContactData();
    const parsed = JSON.parse(raw) as Partial<ArtistContactData>;
    const items: ContactDetailItem[] = Array.isArray(parsed.items)
      ? parsed.items
          .filter((item): item is ContactDetailItem => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            id: typeof item.id === 'string' ? item.id : createContactId(),
            label: typeof item.label === 'string' ? item.label : '',
            value: typeof item.value === 'string' ? item.value : '',
            href: typeof item.href === 'string' ? item.href : '',
            note: typeof item.note === 'string' ? item.note : '',
          }))
      : createDefaultContactData().items;

    return {
      introNote: typeof parsed.introNote === 'string' ? parsed.introNote : '',
      items,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return createDefaultContactData();
  }
}

export function saveContactData(data: ArtistContactData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

/**
 * Safely resolves an optional clickable href for a contact item.
 * Only allows http(s):, mailto:, and tel: schemes.
 */
export function resolveSafeContactHref(item: ContactDetailItem): string | null {
  const rawHref = item.href.trim();
  const rawValue = item.value.trim();
  const lowerLabel = item.label.trim().toLowerCase();

  if (rawHref) {
    if (/^(https?:\/\/|mailto:|tel:)/i.test(rawHref)) {
      return rawHref;
    }
    if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(rawHref)) {
      return `https://${rawHref}`;
    }
    return null;
  }

  if (!rawValue) return null;

  if (lowerLabel.includes('mail') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawValue)) {
    return `mailto:${rawValue}`;
  }

  if (lowerLabel.includes('tel') || lowerLabel.includes('phone') || lowerLabel.includes('연락')) {
    const cleaned = rawValue.replace(/[^+\d-]/g, '');
    return cleaned ? `tel:${cleaned}` : null;
  }

  if (/^https?:\/\//i.test(rawValue)) {
    return rawValue;
  }

  return null;
}
