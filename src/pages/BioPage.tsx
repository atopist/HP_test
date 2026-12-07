import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  FolderPlus,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { SpatialBackdrop } from '../components/SpatialBackdrop';
import { SpatialGlassPanel } from '../components/SpatialGlassPanel';
import {
  ArtistBioData,
  CvCategory,
  CvEntry,
  createEmptyBioData,
  createEntryId,
  getCategoryFieldHints,
  loadBioData,
  saveBioData,
} from '../types/bio';

import { MenuWindowId } from '../types/portfolio';

interface BioPageProps {
  onBackToSpace: () => void;
  onNavigatePage: (page: MenuWindowId) => void;
}

interface DraftRow {
  year: string;
  title: string;
  organization: string;
  note: string;
}

const EMPTY_DRAFT: DraftRow = {
  year: '',
  title: '',
  organization: '',
  note: '',
};

const EDIT_PASSCODE = '1234';

function formatSavedTime(iso: string | null): string {
  if (!iso) return '자동 저장 대기';
  try {
    const date = new Date(iso);
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm} 저장됨`;
  } catch {
    return '자동 저장됨';
  }
}

function formatIndex(idx: number): string {
  return String(idx + 1).padStart(2, '0');
}

export function BioPage({ onBackToSpace, onNavigatePage }: BioPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);

  const [data, setData] = useState<ArtistBioData>(() => loadBioData());
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);

  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [newCategoryLabel, setNewCategoryLabel] = useState('');
  const [newCategoryEnglish, setNewCategoryEnglish] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const [showPasscodePrompt, setShowPasscodePrompt] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  const persistUpdate = useCallback(
    (updater: (prev: ArtistBioData) => ArtistBioData) => {
      setData((prev) => {
        const next: ArtistBioData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        saveBioData(next);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (showPasscodePrompt) {
      passcodeInputRef.current?.focus();
    }
  }, [showPasscodePrompt]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (showPasscodePrompt) {
        setShowPasscodePrompt(false);
        setPasscodeInput('');
        setPasscodeError(false);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        target.blur();
        return;
      }
      onBackToSpace();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBackToSpace, showPasscodePrompt]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(el.scrollHeight - el.clientHeight, 1);
    setScrollProgress(el.scrollTop / maxScroll);
  };

  const handleSelectSection = (filter: string, index: number) => {
    setActiveFilter(filter);
    setActiveSectionIndex(index);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenPasscodePrompt = () => {
    setShowPasscodePrompt(true);
    setPasscodeInput('');
    setPasscodeError(false);
  };

  const handleCancelPasscode = () => {
    setShowPasscodePrompt(false);
    setPasscodeInput('');
    setPasscodeError(false);
  };

  const handlePasscodeSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (passcodeInput.trim() === EDIT_PASSCODE) {
      setMode('edit');
      setActiveFilter('all');
      setShowPasscodePrompt(false);
      setPasscodeInput('');
      setPasscodeError(false);
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setPasscodeError(true);
      setPasscodeInput('');
      passcodeInputRef.current?.focus();
    }
  };

  const handleExitEditMode = () => {
    setMode('preview');
    setConfirmReset(false);
    setConfirmDeleteCategoryId(null);
  };

  const updateProfileField = <K extends keyof ArtistBioData['profile']>(
    field: K,
    value: ArtistBioData['profile'][K],
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        [field]: value,
      },
    }));
  };

  // --- Dynamic CV Category Management (Add / Rename / Reorder / Delete) ---

  const handleAddCategory = (event: FormEvent) => {
    event.preventDefault();
    const trimmedLabel = newCategoryLabel.trim();
    if (!trimmedLabel) return;

    const created: CvCategory = {
      id: createEntryId('cat'),
      label: trimmedLabel,
      englishLabel: newCategoryEnglish.trim(),
      entries: [],
    };

    persistUpdate((prev) => ({
      ...prev,
      cvCategories: [...prev.cvCategories, created],
    }));

    setNewCategoryLabel('');
    setNewCategoryEnglish('');
  };

  const updateCategoryMeta = (
    categoryId: string,
    field: 'label' | 'englishLabel',
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.map((cat) =>
        cat.id === categoryId ? { ...cat, [field]: value } : cat,
      ),
    }));
  };

  const moveCategory = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => {
      const list = [...prev.cvCategories];
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, cvCategories: list };
    });
  };

  const handleDeleteCategory = (category: CvCategory) => {
    if (
      category.entries.length > 0 &&
      confirmDeleteCategoryId !== category.id
    ) {
      setConfirmDeleteCategoryId(category.id);
      window.setTimeout(() => {
        setConfirmDeleteCategoryId((cur) => (cur === category.id ? null : cur));
      }, 4000);
      return;
    }

    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.filter((cat) => cat.id !== category.id),
    }));
    if (activeFilter === category.id) {
      setActiveFilter('all');
    }
    setConfirmDeleteCategoryId(null);
  };

  // --- CV Entry Management within a Category ---

  const getDraft = (categoryId: string): DraftRow =>
    drafts[categoryId] ?? EMPTY_DRAFT;

  const updateDraftField = (
    categoryId: string,
    field: keyof DraftRow,
    value: string,
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [categoryId]: {
        ...(prev[categoryId] ?? EMPTY_DRAFT),
        [field]: value,
      },
    }));
  };

  const handleAddEntry = (categoryId: string, event: FormEvent) => {
    event.preventDefault();
    const draft = getDraft(categoryId);
    const hasContent =
      draft.year.trim() || draft.title.trim() || draft.organization.trim();
    if (!hasContent) return;

    const newEntry: CvEntry = {
      id: createEntryId('entry'),
      year: draft.year.trim(),
      title: draft.title.trim(),
      organization: draft.organization.trim(),
      note: draft.note.trim(),
    };

    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.map((cat) =>
        cat.id === categoryId
          ? { ...cat, entries: [...cat.entries, newEntry] }
          : cat,
      ),
    }));

    setDrafts((prev) => ({
      ...prev,
      [categoryId]: { ...EMPTY_DRAFT },
    }));
  };

  const updateEntryField = (
    categoryId: string,
    entryId: string,
    field: keyof Omit<CvEntry, 'id'>,
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.map((cat) =>
        cat.id === categoryId
          ? {
              ...cat,
              entries: cat.entries.map((item) =>
                item.id === entryId ? { ...item, [field]: value } : item,
              ),
            }
          : cat,
      ),
    }));
  };

  const deleteEntry = (categoryId: string, entryId: string) => {
    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.map((cat) =>
        cat.id === categoryId
          ? {
              ...cat,
              entries: cat.entries.filter((item) => item.id !== entryId),
            }
          : cat,
      ),
    }));
  };

  const moveEntry = (categoryId: string, index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => ({
      ...prev,
      cvCategories: prev.cvCategories.map((cat) => {
        if (cat.id !== categoryId) return cat;
        const list = [...cat.entries];
        if (targetIndex < 0 || targetIndex >= list.length) return cat;
        const [moved] = list.splice(index, 1);
        list.splice(targetIndex, 0, moved);
        return { ...cat, entries: list };
      }),
    }));
  };

  const handleResetAll = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh = createEmptyBioData();
    setData(fresh);
    saveBioData(fresh);
    setDrafts({});
    setActiveFilter('all');
    setConfirmReset(false);
    setConfirmDeleteCategoryId(null);
  };

  const totalCvCount = data.cvCategories.reduce(
    (sum, cat) => sum + cat.entries.length,
    0,
  );

  const profileMetaItems = [
    data.profile.birthYear ? `b. ${data.profile.birthYear}` : '',
    data.profile.basedIn,
    data.profile.medium,
  ].filter(Boolean);

  const showIntro = activeFilter === 'all' || activeFilter === 'intro';
  const visibleCategories =
    activeFilter === 'all'
      ? data.cvCategories
      : activeFilter === 'intro'
        ? []
        : data.cvCategories.filter((c) => c.id === activeFilter);

  return (
    <div className="fixed inset-0 z-30 overflow-hidden text-[#082d52]">
      {/* Live 3D Sky-Blue Curved-Glass Chamber Backdrop */}
      <SpatialBackdrop
        variant="bio"
        scrollProgress={scrollProgress}
        activeSectionIndex={activeSectionIndex}
      />

      {/* Scrollable Semantic Spatial Monograph Layer over the 3D Chamber */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative z-10 h-full w-full overflow-y-auto select-text"
      >
        {/* Top Bar Contract: 3-zone single-row luminous spatial header */}
        <header className="sticky top-0 z-20 border-b border-white/80 bg-[#edf7ff]/90 px-6 py-4 md:px-10 print:hidden">
          <div className="mx-auto flex max-w-[1040px] items-center justify-between gap-8">
            {/* Zone 1: Single-element brand wordmark */}
            <button
              type="button"
              onClick={onBackToSpace}
              className="font-geometric text-lg font-semibold tracking-[0.14em] text-[#082d52] hover:text-[#0d5ca6] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0d5ca6]"
            >
              LEE TAE YONG
            </button>

            {/* Zone 2: Clean single-line spatial room navigation */}
            <nav
              aria-label="포트폴리오 공간 이동"
              className="hidden sm:flex items-center gap-7 text-sm font-medium text-[#29527a]"
            >
              <button
                type="button"
                onClick={onBackToSpace}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Space
              </button>
              <button
                type="button"
                onClick={() => handleSelectSection('all', 0)}
                aria-current="page"
                className="text-[#082d52] underline underline-offset-4 decoration-[#0d5ca6] decoration-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Bio
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('works')}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Works
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('statement')}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Statement
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('contact')}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Contact
              </button>
            </nav>

            {/* Zone 3: Single primary action */}
            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={onBackToSpace}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>메인 공간으로</span>
              </button>
            </div>
          </div>
        </header>

        {/* Floating Spatial Glass Windows Stack */}
        <div className="mx-auto max-w-[1040px] px-5 pt-10 pb-24 md:px-10 md:pt-14 space-y-8">
          {/* Hero Glass Monolith */}
          <SpatialGlassPanel
            indexLabel="01 · BIO"
            headerRight="/bio · Artist Profile & Curriculum Vitae"
          >
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-geometric text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[#07294b] [text-wrap:balance]">
                  {data.profile.koreanName || '이태용'}{' '}
                  <span className="font-normal text-[#1d5b96]/85">
                    {data.profile.englishName || 'LEE TAE YONG'}
                  </span>
                </h1>
                {profileMetaItems.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#2d5882]">
                    {profileMetaItems.map((meta, idx) => (
                      <span key={meta} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{meta}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Utility Controls */}
              <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={handleExitEditMode}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d5ca6] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>편집 완료</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#b9defb] bg-white/90 px-3.5 py-2.5 text-xs font-medium text-[#154878] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>인쇄</span>
                </button>

                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      confirmReset
                        ? 'border-[#c83e3e] bg-[#fff1f1] text-[#a32222]'
                        : 'border-[#b9defb] bg-white/90 text-[#154878] hover:bg-white'
                    }`}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{confirmReset ? '다시 눌러 초기화' : '초기화'}</span>
                  </button>
                )}
              </div>
            </div>

            {mode === 'edit' && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#cce6fa]/70 pt-4 text-xs text-[#2b5882]/85 print:hidden">
                <span className="inline-flex items-center gap-1 text-[#0d5ca6] font-medium">
                  <Check className="h-3.5 w-3.5" />
                  <span className="tabular-nums">{formatSavedTime(data.updatedAt)}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  CV 분류 {data.cvCategories.length}개
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">등록된 이력 {totalCvCount}건</span>
                <span aria-hidden="true">·</span>
                <span>항목명 수정·추가·삭제 및 내용 편집이 가능합니다</span>
              </div>
            )}

            {/* Dynamic Spatial Window Filter Bar */}
            <div
              role="tablist"
              aria-label="Bio 및 CV 창 필터"
              className="mt-6 flex items-center gap-1.5 overflow-x-auto border-t border-[#cce6fa]/70 pt-5 print:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'all'}
                onClick={() => handleSelectSection('all', 0)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === 'all'
                    ? 'bg-[#0d5ca6] text-white'
                    : 'bg-white/70 text-[#1d4c78] hover:bg-white'
                }`}
              >
                전체 창
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeFilter === 'intro'}
                onClick={() => handleSelectSection('intro', 1)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFilter === 'intro'
                    ? 'bg-[#0d5ca6] text-white'
                    : 'bg-white/70 text-[#1d4c78] hover:bg-white'
                }`}
              >
                자기소개
              </button>
              {data.cvCategories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={activeFilter === cat.id}
                  onClick={() => handleSelectSection(cat.id, idx + 2)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeFilter === cat.id
                      ? 'bg-[#0d5ca6] text-white'
                      : 'bg-white/70 text-[#1d4c78] hover:bg-white'
                  }`}
                >
                  {cat.label || '제목 없음'}
                  {cat.entries.length > 0 && (
                    <span className="ml-1.5 opacity-70 tabular-nums">
                      {cat.entries.length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </SpatialGlassPanel>

          {/* Floating Window 00: 자기소개 */}
          {showIntro && (
            <SpatialGlassPanel
              id="bio-intro"
              indexLabel="00 · 자기소개"
              headerRight="Artist Biography"
            >
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="lg:col-span-4 space-y-5">
                  <div>
                    <h2 className="font-geometric text-2xl font-semibold text-[#07294b]">
                      자기소개
                    </h2>
                    <p className="mt-1 text-xs text-[#3b6891]">Artist Profile</p>
                  </div>

                  {mode === 'edit' ? (
                    <div className="space-y-3.5">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="profile-korean-name"
                            className="block text-xs font-medium text-[#244e77] mb-1.5"
                          >
                            국문 이름
                          </label>
                          <input
                            id="profile-korean-name"
                            type="text"
                            value={data.profile.koreanName}
                            onChange={(e) =>
                              updateProfileField('koreanName', e.target.value)
                            }
                            placeholder="이태용"
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="profile-english-name"
                            className="block text-xs font-medium text-[#244e77] mb-1.5"
                          >
                            영문 이름
                          </label>
                          <input
                            id="profile-english-name"
                            type="text"
                            value={data.profile.englishName}
                            onChange={(e) =>
                              updateProfileField('englishName', e.target.value)
                            }
                            placeholder="LEE TAE YONG"
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="profile-birth-year"
                            className="block text-xs font-medium text-[#244e77] mb-1.5"
                          >
                            출생 연도
                          </label>
                          <input
                            id="profile-birth-year"
                            type="text"
                            value={data.profile.birthYear}
                            onChange={(e) =>
                              updateProfileField('birthYear', e.target.value)
                            }
                            placeholder="예: 1992"
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm tabular-nums text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="profile-based-in"
                            className="block text-xs font-medium text-[#244e77] mb-1.5"
                          >
                            활동 지역
                          </label>
                          <input
                            id="profile-based-in"
                            type="text"
                            value={data.profile.basedIn}
                            onChange={(e) =>
                              updateProfileField('basedIn', e.target.value)
                            }
                            placeholder="예: 서울 기반 활동"
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="profile-medium"
                          className="block text-xs font-medium text-[#244e77] mb-1.5"
                        >
                          주요 매체 / 분야
                        </label>
                        <input
                          id="profile-medium"
                          type="text"
                          value={data.profile.medium}
                          onChange={(e) =>
                            updateProfileField('medium', e.target.value)
                          }
                          placeholder="예: 회화, 설치, 미디어 아트"
                          className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <dl className="space-y-2.5 text-sm text-[#2c547c]">
                      <div className="flex gap-3">
                        <dt className="w-20 shrink-0 text-[#5a82a8]">작가명</dt>
                        <dd className="text-[#082d52] font-medium">
                          {data.profile.koreanName || '이태용'} (
                          {data.profile.englishName || 'LEE TAE YONG'})
                        </dd>
                      </div>
                      {data.profile.birthYear && (
                        <div className="flex gap-3">
                          <dt className="w-20 shrink-0 text-[#5a82a8]">출생</dt>
                          <dd className="tabular-nums">{data.profile.birthYear}</dd>
                        </div>
                      )}
                      {data.profile.basedIn && (
                        <div className="flex gap-3">
                          <dt className="w-20 shrink-0 text-[#5a82a8]">
                            활동 지역
                          </dt>
                          <dd>{data.profile.basedIn}</dd>
                        </div>
                      )}
                      {data.profile.medium && (
                        <div className="flex gap-3">
                          <dt className="w-20 shrink-0 text-[#5a82a8]">
                            주요 매체
                          </dt>
                          <dd>{data.profile.medium}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                </div>

                <div className="lg:col-span-8 space-y-6">
                  {mode === 'edit' ? (
                    <>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label
                            htmlFor="bio-korean"
                            className="text-xs font-medium text-[#244e77]"
                          >
                            국문 자기소개
                          </label>
                          <span className="text-xs text-[#5d84a8] tabular-nums">
                            {data.profile.bioKorean.length}자
                          </span>
                        </div>
                        <textarea
                          id="bio-korean"
                          rows={7}
                          value={data.profile.bioKorean}
                          onChange={(e) =>
                            updateProfileField('bioKorean', e.target.value)
                          }
                          placeholder="작가님의 작업 세계, 주요 관심사, 매체적 특징과 활동 배경을 자유롭게 입력해 주세요."
                          className="w-full rounded-xl border border-[#bdddf8] bg-white px-4 py-3.5 text-[15px] leading-[1.75] text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none resize-y"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label
                            htmlFor="bio-english"
                            className="text-xs font-medium text-[#244e77]"
                          >
                            영문 자기소개 (선택)
                          </label>
                          <span className="text-xs text-[#5d84a8] tabular-nums">
                            {data.profile.bioEnglish.length} chars
                          </span>
                        </div>
                        <textarea
                          id="bio-english"
                          rows={4}
                          value={data.profile.bioEnglish}
                          onChange={(e) =>
                            updateProfileField('bioEnglish', e.target.value)
                          }
                          placeholder="Optional English artist biography for international exhibitions and curators."
                          className="w-full rounded-xl border border-[#bdddf8] bg-white px-4 py-3.5 text-[15px] leading-[1.7] text-[#082d52] placeholder:text-[#7da3c4] focus:border-[#0d5ca6] focus:outline-none resize-y"
                        />
                      </div>
                    </>
                  ) : (
                    <div className="space-y-6">
                      {data.profile.bioKorean.trim() ? (
                        <p className="whitespace-pre-line text-[16px] leading-[1.85] text-[#11395f] max-w-[68ch]">
                          {data.profile.bioKorean}
                        </p>
                      ) : (
                        <p className="py-3 text-sm text-[#587fa3]">
                          등록된 자기소개가 없습니다.
                        </p>
                      )}

                      {data.profile.bioEnglish.trim() && (
                        <p className="whitespace-pre-line border-t border-[#d6eafb] pt-6 text-[15px] leading-[1.8] text-[#325b82] max-w-[68ch]">
                          {data.profile.bioEnglish}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </SpatialGlassPanel>
          )}

          {/* Dynamic Floating CV Category Windows */}
          {visibleCategories.map((category) => {
            const originalIndex = data.cvCategories.findIndex(
              (c) => c.id === category.id,
            );
            return (
              <CvCategoryWindow
                key={category.id}
                indexLabel={formatIndex(originalIndex)}
                category={category}
                categoryIndex={originalIndex}
                totalCategories={data.cvCategories.length}
                draft={getDraft(category.id)}
                mode={mode}
                confirmingDelete={confirmDeleteCategoryId === category.id}
                onUpdateCategoryMeta={(field, value) =>
                  updateCategoryMeta(category.id, field, value)
                }
                onMoveCategory={(dir) => moveCategory(originalIndex, dir)}
                onDeleteCategory={() => handleDeleteCategory(category)}
                onDraftChange={(field, value) =>
                  updateDraftField(category.id, field, value)
                }
                onAdd={(e) => handleAddEntry(category.id, e)}
                onUpdateEntry={(id, field, value) =>
                  updateEntryField(category.id, id, field, value)
                }
                onDeleteEntry={(id) => deleteEntry(category.id, id)}
                onMoveEntry={(idx, dir) => moveEntry(category.id, idx, dir)}
              />
            );
          })}

          {/* Add New CV Category Glass Panel (Edit Mode Only) */}
          {mode === 'edit' && (
            <SpatialGlassPanel
              indexLabel="NEW CV WINDOW"
              headerRight="Add CV Category"
              className="print:hidden"
            >
              <form onSubmit={handleAddCategory}>
                <div className="flex items-center gap-2 text-xs font-medium text-[#154f87] mb-4">
                  <FolderPlus className="h-4 w-4" />
                  <span>새 CV 항목 창 추가</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor="new-cv-category-label"
                      className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                    >
                      항목명 (국문)
                    </label>
                    <input
                      id="new-cv-category-label"
                      type="text"
                      value={newCategoryLabel}
                      onChange={(e) => setNewCategoryLabel(e.target.value)}
                      placeholder="예: 수상, 출판, 프로젝트, 강의"
                      className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-cv-category-en"
                      className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                    >
                      영문 부제 (선택)
                    </label>
                    <input
                      id="new-cv-category-en"
                      type="text"
                      value={newCategoryEnglish}
                      onChange={(e) => setNewCategoryEnglish(e.target.value)}
                      placeholder="예: Awards & Grants"
                      className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>항목 추가</span>
                  </button>
                </div>
              </form>
            </SpatialGlassPanel>
          )}

          {/* Floating Glass Footer with Discreet Passcode-Protected Edit Mode */}
          <footer className="rounded-2xl border border-white/85 bg-[#eff8ff]/88 px-6 py-5 text-xs text-[#3a658e] shadow-[0_10px_30px_rgba(10,64,122,0.1)] print:hidden">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
              <span>
                © {new Date().getFullYear()}{' '}
                {data.profile.englishName || 'LEE TAE YONG'}. Artist Portfolio
              </span>

              <div className="flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={onBackToSpace}
                  className="inline-flex items-center gap-1.5 font-medium text-[#0d5ca6] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>3D 메인 공간으로</span>
                </button>

                <span className="h-3 w-px bg-[#b8dbf8]" aria-hidden="true" />

                {mode === 'edit' ? (
                  <button
                    type="button"
                    onClick={handleExitEditMode}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0d5ca6] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    <span>편집 종료</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenPasscodePrompt}
                    className="inline-flex items-center gap-1 text-[11px] text-[#5e85aa] hover:text-[#0d5ca6] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Lock className="h-3 w-3" />
                    <span>편집 모드</span>
                  </button>
                )}
              </div>
            </div>

            {showPasscodePrompt && mode === 'preview' && (
              <form
                onSubmit={handlePasscodeSubmit}
                className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-[#d8ecfc] pt-4"
              >
                <label
                  htmlFor="bio-edit-passcode"
                  className="text-[11px] text-[#3a658e]"
                >
                  관리자 비밀번호
                </label>
                <input
                  ref={passcodeInputRef}
                  id="bio-edit-passcode"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  value={passcodeInput}
                  onChange={(e) => {
                    setPasscodeInput(e.target.value);
                    if (passcodeError) setPasscodeError(false);
                  }}
                  placeholder="비밀번호 입력"
                  className={`w-36 rounded-lg border bg-white px-3 py-1.5 text-xs text-[#082d52] placeholder:text-[#8eb0ce] focus:outline-none ${
                    passcodeError
                      ? 'border-[#c83e3e] focus:border-[#c83e3e]'
                      : 'border-[#bdddf8] focus:border-[#0d5ca6]'
                  }`}
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#0d5ca6] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  확인
                </button>
                <button
                  type="button"
                  onClick={handleCancelPasscode}
                  className="rounded-lg border border-[#c2dff8] bg-white px-3 py-1.5 text-xs text-[#3b668f] hover:bg-[#eef7ff] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  취소
                </button>
                {passcodeError && (
                  <span
                    role="alert"
                    className="w-full text-right text-[11px] text-[#b42c2c]"
                  >
                    비밀번호가 일치하지 않습니다.
                  </span>
                )}
              </form>
            )}
          </footer>
        </div>
      </div>
    </div>
  );
}

interface CvCategoryWindowProps {
  indexLabel: string;
  category: CvCategory;
  categoryIndex: number;
  totalCategories: number;
  draft: DraftRow;
  mode: 'edit' | 'preview';
  confirmingDelete: boolean;
  onUpdateCategoryMeta: (field: 'label' | 'englishLabel', value: string) => void;
  onMoveCategory: (direction: -1 | 1) => void;
  onDeleteCategory: () => void;
  onDraftChange: (field: keyof DraftRow, value: string) => void;
  onAdd: (event: FormEvent) => void;
  onUpdateEntry: (
    id: string,
    field: keyof Omit<CvEntry, 'id'>,
    value: string,
  ) => void;
  onDeleteEntry: (id: string) => void;
  onMoveEntry: (index: number, direction: -1 | 1) => void;
}

function CvCategoryWindow({
  indexLabel,
  category,
  categoryIndex,
  totalCategories,
  draft,
  mode,
  confirmingDelete,
  onUpdateCategoryMeta,
  onMoveCategory,
  onDeleteCategory,
  onDraftChange,
  onAdd,
  onUpdateEntry,
  onDeleteEntry,
  onMoveEntry,
}: CvCategoryWindowProps) {
  const hints = getCategoryFieldHints(category);
  const headerRight = category.englishLabel
    ? `${category.englishLabel} · ${category.entries.length}`
    : `${category.entries.length}건`;

  return (
    <SpatialGlassPanel
      id={`cv-${category.id}`}
      indexLabel={`${indexLabel} · ${category.label || '제목 없음'}`}
      headerRight={headerRight}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-12">
        {/* Left Column: Category Heading (Editable / Reorderable / Deletable in Edit Mode) */}
        <div className="lg:col-span-3">
          {mode === 'preview' ? (
            <div>
              <h3 className="font-geometric text-2xl font-semibold text-[#07294b]">
                {category.label || '제목 없음'}
              </h3>
              {category.englishLabel && (
                <p className="mt-1 text-xs text-[#4b769e]">
                  {category.englishLabel}
                </p>
              )}
              <p className="mt-2 text-xs text-[#5d86ab] tabular-nums">
                {category.entries.length}개 항목
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#cce4fa] bg-white/95 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#3b6994] tabular-nums">
                  분류 {indexLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onMoveCategory(-1)}
                    disabled={categoryIndex === 0}
                    aria-label="항목 위로 이동"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMoveCategory(1)}
                    disabled={categoryIndex === totalCategories - 1}
                    aria-label="항목 아래로 이동"
                    className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteCategory}
                    aria-label="항목 삭제"
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                      confirmingDelete
                        ? 'bg-[#ffefef] text-[#b42c2c]'
                        : 'text-[#6689aa] hover:bg-[#ffefef] hover:text-[#b42c2c]'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {confirmingDelete && <span>삭제 확인</span>}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor={`cv-cat-label-${category.id}`}
                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                >
                  항목명
                </label>
                <input
                  id={`cv-cat-label-${category.id}`}
                  type="text"
                  value={category.label}
                  onChange={(e) => onUpdateCategoryMeta('label', e.target.value)}
                  placeholder="항목명 입력"
                  className="w-full rounded-lg border border-[#c6e2fa] bg-[#fafdff] px-3 py-2 text-base font-semibold text-[#07294b] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={`cv-cat-en-${category.id}`}
                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                >
                  영문 부제 (선택)
                </label>
                <input
                  id={`cv-cat-en-${category.id}`}
                  type="text"
                  value={category.englishLabel}
                  onChange={(e) =>
                    onUpdateCategoryMeta('englishLabel', e.target.value)
                  }
                  placeholder="English Subtitle"
                  className="w-full rounded-lg border border-[#c6e2fa] bg-[#fafdff] px-3 py-1.5 text-xs text-[#2b5882] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                />
              </div>

              <p className="text-[11px] text-[#5c84a8] tabular-nums">
                등록된 이력 {category.entries.length}건
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Entries & Inline Add Form */}
        <div className="lg:col-span-9">
          {mode === 'preview' ? (
            category.entries.length > 0 ? (
              <ul className="divide-y divide-[#d9ecfb]">
                {category.entries.map((entry) => (
                  <li
                    key={entry.id}
                    className="grid grid-cols-1 gap-1 py-3.5 first:pt-0 last:pb-0 sm:grid-cols-[112px_1fr] sm:gap-6"
                  >
                    <div className="text-sm font-medium text-[#1b5791] tabular-nums">
                      {entry.year || '—'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[#082d52]">
                        {entry.title}
                        {entry.organization && (
                          <span className="font-normal text-[#355e85]">
                            {entry.title ? ', ' : ''}
                            {entry.organization}
                          </span>
                        )}
                      </div>
                      {entry.note && (
                        <p className="mt-0.5 text-xs text-[#557fa6]">
                          {entry.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-sm text-[#6087ab]">
                등록된 {category.label || '항목'} 이력이 없습니다.
              </p>
            )
          ) : (
            <div className="space-y-4">
              {category.entries.length > 0 && (
                <div className="space-y-2.5">
                  {category.entries.map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#cce4fa] bg-white p-3 sm:grid-cols-[96px_1fr_1fr_auto] sm:items-start"
                    >
                      <input
                        type="text"
                        aria-label={`${category.label} 연도`}
                        value={entry.year}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, 'year', e.target.value)
                        }
                        placeholder={hints.yearPlaceholder}
                        className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-2.5 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                      />
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          aria-label={`${category.label} ${hints.titleFieldLabel}`}
                          value={entry.title}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, 'title', e.target.value)
                          }
                          placeholder={hints.titlePlaceholder}
                          className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm font-medium text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          aria-label={`${category.label} 비고`}
                          value={entry.note}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, 'note', e.target.value)
                          }
                          placeholder={hints.notePlaceholder}
                          className="w-full rounded-lg border border-transparent bg-transparent px-3 py-1 text-xs text-[#416b92] placeholder:text-[#96b6d2] focus:border-[#d6eafb] focus:bg-[#fafdff] focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        aria-label={`${category.label} ${hints.orgFieldLabel}`}
                        value={entry.organization}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, 'organization', e.target.value)
                        }
                        placeholder={hints.organizationPlaceholder}
                        className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm text-[#1a4773] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => onMoveEntry(idx, -1)}
                          disabled={idx === 0}
                          aria-label="위로 이동"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onMoveEntry(idx, 1)}
                          disabled={idx === category.entries.length - 1}
                          aria-label="아래로 이동"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label="이력 삭제"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6689aa] hover:bg-[#ffefef] hover:text-[#b42c2c] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={onAdd}
                className="rounded-xl border border-dashed border-[#9ccdf6] bg-[#eef7ff]/85 p-4"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[100px_1fr_1fr]">
                  <div>
                    <label
                      htmlFor={`draft-${category.id}-year`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      연도
                    </label>
                    <input
                      id={`draft-${category.id}-year`}
                      type="text"
                      value={draft.year}
                      onChange={(e) => onDraftChange('year', e.target.value)}
                      placeholder={hints.yearPlaceholder}
                      className="w-full rounded-lg border border-[#c0dff8] bg-white px-2.5 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`draft-${category.id}-title`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      {hints.titleFieldLabel}
                    </label>
                    <input
                      id={`draft-${category.id}-title`}
                      type="text"
                      value={draft.title}
                      onChange={(e) => onDraftChange('title', e.target.value)}
                      placeholder={hints.titlePlaceholder}
                      className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`draft-${category.id}-org`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      {hints.orgFieldLabel}
                    </label>
                    <input
                      id={`draft-${category.id}-org`}
                      type="text"
                      value={draft.organization}
                      onChange={(e) =>
                        onDraftChange('organization', e.target.value)
                      }
                      placeholder={hints.organizationPlaceholder}
                      className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    aria-label={`${category.label} 추가 비고`}
                    value={draft.note}
                    onChange={(e) => onDraftChange('note', e.target.value)}
                    placeholder={hints.notePlaceholder}
                    className="flex-1 rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{category.label || '항목'} 추가</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </SpatialGlassPanel>
  );
}
