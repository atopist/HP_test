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
  ArtistStatementData,
  StatementCategory,
  StatementEntry,
  createDefaultStatementData,
  createStatementId,
  loadStatementData,
  saveStatementData,
} from '../types/statement';

import { MenuWindowId } from '../types/portfolio';

interface StatementPageProps {
  onBackToSpace: () => void;
  onNavigatePage: (page: MenuWindowId) => void;
}

interface EntryDraft {
  year: string;
  title: string;
  author: string;
  context: string;
  body: string;
}

const EMPTY_ENTRY_DRAFT: EntryDraft = {
  year: '',
  title: '',
  author: '',
  context: '',
  body: '',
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

export function StatementPage({
  onBackToSpace,
  onNavigatePage,
}: StatementPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);

  const [data, setData] = useState<ArtistStatementData>(() => loadStatementData());
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [activeCategoryId, setActiveCategoryId] = useState<string>('all');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);

  const [entryDrafts, setEntryDrafts] = useState<Record<string, EntryDraft>>({});
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryEnglish, setNewCategoryEnglish] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const [showPasscodePrompt, setShowPasscodePrompt] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  const persistUpdate = useCallback(
    (updater: (prev: ArtistStatementData) => ArtistStatementData) => {
      setData((prev) => {
        const next: ArtistStatementData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        saveStatementData(next);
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

  const handleSelectCategoryFilter = (categoryId: string, index: number) => {
    setActiveCategoryId(categoryId);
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
      setActiveCategoryId('all');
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

  // --- Category Management ---

  const handleAddCategory = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = newCategoryName.trim();
    if (!trimmedName) return;

    const created: StatementCategory = {
      id: createStatementId('cat'),
      name: trimmedName,
      englishName: newCategoryEnglish.trim(),
      entries: [],
    };

    persistUpdate((prev) => ({
      ...prev,
      categories: [...prev.categories, created],
    }));

    setNewCategoryName('');
    setNewCategoryEnglish('');
  };

  const updateCategoryMeta = (
    categoryId: string,
    field: 'name' | 'englishName',
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === categoryId ? { ...cat, [field]: value } : cat,
      ),
    }));
  };

  const moveCategory = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => {
      const list = [...prev.categories];
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, categories: list };
    });
  };

  const handleDeleteCategory = (category: StatementCategory) => {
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
      categories: prev.categories.filter((cat) => cat.id !== category.id),
    }));
    if (activeCategoryId === category.id) {
      setActiveCategoryId('all');
    }
    setConfirmDeleteCategoryId(null);
  };

  // --- Entry Management ---

  const getDraft = (categoryId: string): EntryDraft =>
    entryDrafts[categoryId] ?? EMPTY_ENTRY_DRAFT;

  const updateDraftField = (
    categoryId: string,
    field: keyof EntryDraft,
    value: string,
  ) => {
    setEntryDrafts((prev) => ({
      ...prev,
      [categoryId]: {
        ...(prev[categoryId] ?? EMPTY_ENTRY_DRAFT),
        [field]: value,
      },
    }));
  };

  const handleAddEntry = (categoryId: string, event: FormEvent) => {
    event.preventDefault();
    const draft = getDraft(categoryId);
    const hasContent = draft.title.trim() || draft.body.trim();
    if (!hasContent) return;

    const newEntry: StatementEntry = {
      id: createStatementId('entry'),
      year: draft.year.trim(),
      title: draft.title.trim(),
      author: draft.author.trim(),
      context: draft.context.trim(),
      body: draft.body.trim(),
    };

    persistUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === categoryId
          ? { ...cat, entries: [...cat.entries, newEntry] }
          : cat,
      ),
    }));

    setEntryDrafts((prev) => ({
      ...prev,
      [categoryId]: { ...EMPTY_ENTRY_DRAFT },
    }));
  };

  const updateEntryField = (
    categoryId: string,
    entryId: string,
    field: keyof Omit<StatementEntry, 'id'>,
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === categoryId
          ? {
              ...cat,
              entries: cat.entries.map((entry) =>
                entry.id === entryId ? { ...entry, [field]: value } : entry,
              ),
            }
          : cat,
      ),
    }));
  };

  const deleteEntry = (categoryId: string, entryId: string) => {
    persistUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) =>
        cat.id === categoryId
          ? {
              ...cat,
              entries: cat.entries.filter((entry) => entry.id !== entryId),
            }
          : cat,
      ),
    }));
  };

  const moveEntry = (
    categoryId: string,
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => ({
      ...prev,
      categories: prev.categories.map((cat) => {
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
    const fresh = createDefaultStatementData();
    setData(fresh);
    saveStatementData(fresh);
    setEntryDrafts({});
    setActiveCategoryId('all');
    setConfirmReset(false);
    setConfirmDeleteCategoryId(null);
  };

  const totalEntriesCount = data.categories.reduce(
    (sum, cat) => sum + cat.entries.length,
    0,
  );

  const visibleCategories =
    activeCategoryId === 'all'
      ? data.categories
      : data.categories.filter((c) => c.id === activeCategoryId);

  return (
    <div className="fixed inset-0 z-30 overflow-hidden text-[#082d52]">
      {/* Live 3D Sky-Blue Curved Manuscript Chamber Backdrop */}
      <SpatialBackdrop
        variant="statement"
        scrollProgress={scrollProgress}
        activeSectionIndex={activeSectionIndex}
      />

      {/* Scrollable Semantic Spatial Archive Layer */}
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
                onClick={() => onNavigatePage('bio')}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                onClick={() => handleSelectCategoryFilter('all', 0)}
                aria-current="page"
                className="text-[#082d52] underline underline-offset-4 decoration-[#0d5ca6] decoration-2 whitespace-nowrap shrink-0 cursor-pointer"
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
            indexLabel="03 · STATEMENT"
            headerRight="/statement · Writings & Critical Archive"
          >
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-geometric text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[#07294b] [text-wrap:balance]">
                  Statement
                </h1>
                {data.categories.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#2d5882]">
                    {data.categories.map((cat, idx) => (
                      <span key={cat.id} className="inline-flex items-center gap-2">
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>{cat.name || '제목 없음'}</span>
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
                <span className="tabular-nums">항목 {data.categories.length}개</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">등록된 글 {totalEntriesCount}편</span>
                <span aria-hidden="true">·</span>
                <span>항목명 수정·추가·삭제 및 글 편집이 가능합니다</span>
              </div>
            )}

            {/* Dynamic Spatial Category Switcher — shifts 3D chamber orbital angle */}
            {data.categories.length > 0 && (
              <div
                role="tablist"
                aria-label="Statement 항목 필터"
                className="mt-6 flex items-center gap-1.5 overflow-x-auto border-t border-[#cce6fa]/70 pt-5 print:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategoryId === 'all'}
                  onClick={() => handleSelectCategoryFilter('all', 0)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategoryId === 'all'
                      ? 'bg-[#0d5ca6] text-white'
                      : 'bg-white/70 text-[#1d4c78] hover:bg-white'
                  }`}
                >
                  전체 창
                </button>
                {data.categories.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCategoryId === cat.id}
                    onClick={() => handleSelectCategoryFilter(cat.id, idx + 1)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategoryId === cat.id
                        ? 'bg-[#0d5ca6] text-white'
                        : 'bg-white/70 text-[#1d4c78] hover:bg-white'
                    }`}
                  >
                    {cat.name || '제목 없음'}
                    {cat.entries.length > 0 && (
                      <span className="ml-1.5 opacity-70 tabular-nums">
                        {cat.entries.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </SpatialGlassPanel>

          {/* Floating Glass Category Windows */}
          {visibleCategories.length === 0 ? (
            <SpatialGlassPanel indexLabel="ARCHIVE" headerRight="Empty">
              <p className="py-6 text-sm text-[#587fa3]">
                등록된 항목이 없습니다.
              </p>
            </SpatialGlassPanel>
          ) : (
            visibleCategories.map((category) => {
              const originalIndex = data.categories.findIndex(
                (c) => c.id === category.id,
              );
              return (
                <StatementCategoryWindow
                  key={category.id}
                  indexLabel={formatIndex(originalIndex)}
                  category={category}
                  categoryIndex={originalIndex}
                  totalCategories={data.categories.length}
                  mode={mode}
                  draft={getDraft(category.id)}
                  confirmingDelete={confirmDeleteCategoryId === category.id}
                  onUpdateCategoryMeta={(field, value) =>
                    updateCategoryMeta(category.id, field, value)
                  }
                  onMoveCategory={(dir) => moveCategory(originalIndex, dir)}
                  onDeleteCategory={() => handleDeleteCategory(category)}
                  onDraftChange={(field, value) =>
                    updateDraftField(category.id, field, value)
                  }
                  onAddEntry={(e) => handleAddEntry(category.id, e)}
                  onUpdateEntry={(entryId, field, value) =>
                    updateEntryField(category.id, entryId, field, value)
                  }
                  onDeleteEntry={(entryId) => deleteEntry(category.id, entryId)}
                  onMoveEntry={(entryIdx, dir) =>
                    moveEntry(category.id, entryIdx, dir)
                  }
                />
              );
            })
          )}

          {/* Add New Category Spatial Glass Panel (Edit Mode Only) */}
          {mode === 'edit' && (
            <SpatialGlassPanel
              indexLabel="NEW WINDOW"
              headerRight="Add Category"
              className="print:hidden"
            >
              <form onSubmit={handleAddCategory}>
                <div className="flex items-center gap-2 text-xs font-medium text-[#154f87] mb-4">
                  <FolderPlus className="h-4 w-4" />
                  <span>새 항목 창 추가</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor="new-statement-category-name"
                      className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                    >
                      항목명 (국문)
                    </label>
                    <input
                      id="new-statement-category-name"
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="예: 인터뷰, 대담, 아티스트 토크"
                      className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-statement-category-en"
                      className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                    >
                      영문 부제 (선택)
                    </label>
                    <input
                      id="new-statement-category-en"
                      type="text"
                      value={newCategoryEnglish}
                      onChange={(e) => setNewCategoryEnglish(e.target.value)}
                      placeholder="예: Interviews & Talks"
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
              <span>© {new Date().getFullYear()} LEE TAE YONG. Artist Portfolio</span>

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
                  htmlFor="statement-edit-passcode"
                  className="text-[11px] text-[#3a658e]"
                >
                  관리자 비밀번호
                </label>
                <input
                  ref={passcodeInputRef}
                  id="statement-edit-passcode"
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

interface StatementCategoryWindowProps {
  indexLabel: string;
  category: StatementCategory;
  categoryIndex: number;
  totalCategories: number;
  mode: 'edit' | 'preview';
  draft: EntryDraft;
  confirmingDelete: boolean;
  onUpdateCategoryMeta: (field: 'name' | 'englishName', value: string) => void;
  onMoveCategory: (direction: -1 | 1) => void;
  onDeleteCategory: () => void;
  onDraftChange: (field: keyof EntryDraft, value: string) => void;
  onAddEntry: (event: FormEvent) => void;
  onUpdateEntry: (
    entryId: string,
    field: keyof Omit<StatementEntry, 'id'>,
    value: string,
  ) => void;
  onDeleteEntry: (entryId: string) => void;
  onMoveEntry: (entryIndex: number, direction: -1 | 1) => void;
}

function StatementCategoryWindow({
  indexLabel,
  category,
  categoryIndex,
  totalCategories,
  mode,
  draft,
  confirmingDelete,
  onUpdateCategoryMeta,
  onMoveCategory,
  onDeleteCategory,
  onDraftChange,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onMoveEntry,
}: StatementCategoryWindowProps) {
  const rightMeta = category.englishName
    ? `${category.englishName} · ${category.entries.length}`
    : `${category.entries.length}편`;

  return (
    <SpatialGlassPanel
      id={`statement-${category.id}`}
      indexLabel={`${indexLabel} · ${category.name || '제목 없음'}`}
      headerRight={rightMeta}
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-4">
          {mode === 'preview' ? (
            <div>
              <h2 className="font-geometric text-2xl font-semibold text-[#07294b]">
                {category.name || '제목 없음'}
              </h2>
              {category.englishName && (
                <p className="mt-1 text-xs text-[#4b769e]">
                  {category.englishName}
                </p>
              )}
              <p className="mt-2 text-xs text-[#5d86ab] tabular-nums">
                {category.entries.length}편
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-xl border border-[#cce4fa] bg-white/95 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#3b6994] tabular-nums">
                  항목 {indexLabel}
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
                  htmlFor={`cat-name-${category.id}`}
                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                >
                  항목명
                </label>
                <input
                  id={`cat-name-${category.id}`}
                  type="text"
                  value={category.name}
                  onChange={(e) => onUpdateCategoryMeta('name', e.target.value)}
                  placeholder="항목명 입력"
                  className="w-full rounded-lg border border-[#c6e2fa] bg-[#fafdff] px-3 py-2 text-base font-semibold text-[#07294b] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor={`cat-en-${category.id}`}
                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                >
                  영문 부제 (선택)
                </label>
                <input
                  id={`cat-en-${category.id}`}
                  type="text"
                  value={category.englishName}
                  onChange={(e) =>
                    onUpdateCategoryMeta('englishName', e.target.value)
                  }
                  placeholder="English Subtitle"
                  className="w-full rounded-lg border border-[#c6e2fa] bg-[#fafdff] px-3 py-1.5 text-xs text-[#2b5882] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                />
              </div>

              <p className="text-[11px] text-[#5c84a8] tabular-nums">
                등록된 글 {category.entries.length}편
              </p>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8">
          {mode === 'preview' ? (
            category.entries.length > 0 ? (
              <div className="divide-y divide-[#d9ecfb]">
                {category.entries.map((entry) => {
                  const metaParts = [entry.year, entry.author, entry.context].filter(
                    Boolean,
                  );
                  return (
                    <article
                      key={entry.id}
                      className="py-7 first:pt-0 last:pb-0 space-y-3"
                    >
                      {metaParts.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#3b6891] tabular-nums">
                          {metaParts.map((part, idx) => (
                            <span
                              key={`${entry.id}-meta-${idx}`}
                              className="inline-flex items-center gap-2"
                            >
                              {idx > 0 && <span aria-hidden="true">·</span>}
                              <span>{part}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {entry.title && (
                        <h3 className="font-geometric text-xl font-semibold text-[#07294b] [text-wrap:balance]">
                          {entry.title}
                        </h3>
                      )}
                      {entry.body && (
                        <p className="whitespace-pre-line text-[15.5px] leading-[1.85] text-[#153e66] max-w-[68ch]">
                          {entry.body}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="py-2 text-sm text-[#6087ab]">
                등록된 {category.name || '항목'} 글이 없습니다.
              </p>
            )
          ) : (
            <div className="space-y-5">
              {category.entries.map((entry, entryIdx) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[#cce4fa] bg-white p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#e5f3fd]">
                    <span className="text-xs font-medium text-[#3b6891] tabular-nums">
                      {category.name || '항목'} #{entryIdx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMoveEntry(entryIdx, -1)}
                        disabled={entryIdx === 0}
                        aria-label="글 위로 이동"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveEntry(entryIdx, 1)}
                        disabled={entryIdx === category.entries.length - 1}
                        aria-label="글 아래로 이동"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label="글 삭제"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[#6689aa] hover:bg-[#ffefef] hover:text-[#b42c2c] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[100px_1fr]">
                    <input
                      type="text"
                      aria-label="연도"
                      value={entry.year}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, 'year', e.target.value)
                      }
                      placeholder="예: 2025"
                      className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      aria-label="글 제목"
                      value={entry.title}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, 'title', e.target.value)
                      }
                      placeholder="글 제목을 입력하세요"
                      className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm font-medium text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      aria-label="필자"
                      value={entry.author}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, 'author', e.target.value)
                      }
                      placeholder="필자 (예: 이태용 / 평론가명)"
                      className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-xs text-[#1c4873] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                    />
                    <input
                      type="text"
                      aria-label="관련 전시 또는 출처"
                      value={entry.context}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, 'context', e.target.value)
                      }
                      placeholder="관련 전시 · 출처 (선택)"
                      className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-xs text-[#1c4873] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <textarea
                    rows={6}
                    aria-label="본문"
                    value={entry.body}
                    onChange={(e) =>
                      onUpdateEntry(entry.id, 'body', e.target.value)
                    }
                    placeholder="본문 내용을 입력하세요."
                    className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3.5 py-3 text-[15px] leading-[1.75] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none resize-y"
                  />
                </div>
              ))}

              <form
                onSubmit={onAddEntry}
                className="rounded-xl border border-dashed border-[#9ccdf6] bg-[#eef7ff]/85 p-5 space-y-3"
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[100px_1fr]">
                  <div>
                    <label
                      htmlFor={`draft-year-${category.id}`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      연도
                    </label>
                    <input
                      id={`draft-year-${category.id}`}
                      type="text"
                      value={draft.year}
                      onChange={(e) => onDraftChange('year', e.target.value)}
                      placeholder="예: 2025"
                      className="w-full rounded-lg border border-[#c0dff8] bg-white px-2.5 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`draft-title-${category.id}`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      제목
                    </label>
                    <input
                      id={`draft-title-${category.id}`}
                      type="text"
                      value={draft.title}
                      onChange={(e) => onDraftChange('title', e.target.value)}
                      placeholder={`${category.name || '새 글'} 제목`}
                      className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    aria-label="새 글 필자"
                    value={draft.author}
                    onChange={(e) => onDraftChange('author', e.target.value)}
                    placeholder="필자 (예: 이태용, 미술평론가 등)"
                    className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="새 글 관련 전시 또는 출처"
                    value={draft.context}
                    onChange={(e) => onDraftChange('context', e.target.value)}
                    placeholder="관련 전시 · 매체 출처 (선택)"
                    className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                  />
                </div>

                <textarea
                  rows={4}
                  aria-label="새 글 본문"
                  value={draft.body}
                  onChange={(e) => onDraftChange('body', e.target.value)}
                  placeholder={`${category.name || '항목'} 본문을 입력하세요.`}
                  className="w-full rounded-lg border border-[#c0dff8] bg-white px-3.5 py-2.5 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{category.name || '항목'} 글 추가</span>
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
