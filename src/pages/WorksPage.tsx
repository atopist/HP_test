import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderPlus,
  ImagePlus,
  Images,
  Lock,
  Maximize2,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SpatialBackdrop } from '../components/SpatialBackdrop';
import { SpatialGlassPanel } from '../components/SpatialGlassPanel';
import { MenuWindowId } from '../types/portfolio';
import {
  ArtistWorksData,
  ArtworkItem,
  WorkSeries,
  createEmptyWorksData,
  createWorksId,
  loadWorksData,
  processImageFile,
  saveWorksData,
} from '../types/works';

interface WorksPageProps {
  onBackToSpace: () => void;
  onNavigatePage: (page: MenuWindowId) => void;
}

interface SeriesDraft {
  title: string;
  subtitle: string;
  coverImageDataUrl: string;
  description: string;
}

interface ArtworkDraft {
  title: string;
  imageDataUrl: string;
  year: string;
  dimensions: string;
  medium: string;
  description: string;
}

const EMPTY_SERIES_DRAFT: SeriesDraft = {
  title: '',
  subtitle: '',
  coverImageDataUrl: '',
  description: '',
};

const EMPTY_ARTWORK_DRAFT: ArtworkDraft = {
  title: '',
  imageDataUrl: '',
  year: '',
  dimensions: '',
  medium: '',
  description: '',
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

export function WorksPage({ onBackToSpace, onNavigatePage }: WorksPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);

  const [data, setData] = useState<ArtistWorksData>(() => createEmptyWorksData());
  const [isLoaded, setIsLoaded] = useState(false);
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [activeSeriesId, setActiveSeriesId] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);

  const [seriesDraft, setSeriesDraft] = useState<SeriesDraft>(EMPTY_SERIES_DRAFT);
  const [artworkDraft, setArtworkDraft] = useState<ArtworkDraft>(EMPTY_ARTWORK_DRAFT);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const [confirmDeleteSeriesId, setConfirmDeleteSeriesId] = useState<string | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [showPasscodePrompt, setShowPasscodePrompt] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  // Hydrate persisted series & artworks from IndexedDB on mount
  useEffect(() => {
    let active = true;
    loadWorksData().then((loaded) => {
      if (!active) return;
      setData(loaded);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistUpdate = useCallback(
    (updater: (prev: ArtistWorksData) => ArtistWorksData) => {
      setData((prev) => {
        const next: ArtistWorksData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        void saveWorksData(next);
        return next;
      });
    },
    [],
  );

  const activeSeries =
    activeSeriesId !== null
      ? data.series.find((s) => s.id === activeSeriesId) ?? null
      : null;

  const activeSeriesIndex =
    activeSeries !== null
      ? data.series.findIndex((s) => s.id === activeSeries.id)
      : -1;

  useEffect(() => {
    if (showPasscodePrompt) {
      passcodeInputRef.current?.focus();
    }
  }, [showPasscodePrompt]);

  // Clear stale lightbox index if artworks list changes
  useEffect(() => {
    if (lightboxIndex === null) return;
    if (!activeSeries || lightboxIndex >= activeSeries.artworks.length) {
      setLightboxIndex(null);
    }
  }, [activeSeries, lightboxIndex]);

  // Keyboard navigation: Lightbox Left/Right/ESC, Passcode ESC, Series back, Space back
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (lightboxIndex !== null && activeSeries) {
        if (event.key === 'Escape') {
          setLightboxIndex(null);
          return;
        }
        if (event.key === 'ArrowLeft' && activeSeries.artworks.length > 1) {
          event.preventDefault();
          setLightboxIndex((prev) =>
            prev === null
              ? null
              : (prev - 1 + activeSeries.artworks.length) %
                activeSeries.artworks.length,
          );
          return;
        }
        if (event.key === 'ArrowRight' && activeSeries.artworks.length > 1) {
          event.preventDefault();
          setLightboxIndex((prev) =>
            prev === null ? null : (prev + 1) % activeSeries.artworks.length,
          );
          return;
        }
        return;
      }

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

      if (activeSeriesId !== null) {
        setActiveSeriesId(null);
        setActiveSectionIndex(0);
        setArtworkDraft(EMPTY_ARTWORK_DRAFT);
        scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      onBackToSpace();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeSeries, activeSeriesId, lightboxIndex, onBackToSpace, showPasscodePrompt]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(el.scrollHeight - el.clientHeight, 1);
    setScrollProgress(el.scrollTop / maxScroll);
  };

  const handleOpenSeries = (seriesId: string, idx: number) => {
    setActiveSeriesId(seriesId);
    setActiveSectionIndex(idx + 1);
    setArtworkDraft(EMPTY_ARTWORK_DRAFT);
    setUploadNotice(null);
    setLightboxIndex(null);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToSeriesList = () => {
    setActiveSeriesId(null);
    setActiveSectionIndex(0);
    setArtworkDraft(EMPTY_ARTWORK_DRAFT);
    setUploadNotice(null);
    setLightboxIndex(null);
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
    setConfirmDeleteSeriesId(null);
    setUploadNotice(null);
  };

  const showTempNotice = (msg: string) => {
    setUploadNotice(msg);
    window.setTimeout(() => {
      setUploadNotice((cur) => (cur === msg ? null : cur));
    }, 3600);
  };

  // --- Image Processing Helper ---

  const handleProcessSingleFile = async (
    file: File | undefined | null,
    onResult: (dataUrl: string) => void,
  ) => {
    if (!file) return;
    setIsUploading(true);
    try {
      const optimized = await processImageFile(file);
      onResult(optimized);
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : '이미지를 처리하지 못했습니다.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  // --- Series (항목) CRUD ---

  const handleAddSeries = (event: FormEvent) => {
    event.preventDefault();
    const trimmedTitle = seriesDraft.title.trim();
    const hasContent =
      trimmedTitle ||
      seriesDraft.coverImageDataUrl ||
      seriesDraft.description.trim();
    if (!hasContent) return;

    const created: WorkSeries = {
      id: createWorksId('series'),
      title: trimmedTitle || '새 시리즈',
      subtitle: seriesDraft.subtitle.trim(),
      coverImageDataUrl: seriesDraft.coverImageDataUrl,
      description: seriesDraft.description.trim(),
      artworks: [],
    };

    persistUpdate((prev) => ({
      ...prev,
      series: [...prev.series, created],
    }));

    setSeriesDraft(EMPTY_SERIES_DRAFT);
  };

  const updateSeriesField = (
    seriesId: string,
    field: keyof Omit<WorkSeries, 'id' | 'artworks'>,
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === seriesId ? { ...s, [field]: value } : s,
      ),
    }));
  };

  const moveSeries = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => {
      const list = [...prev.series];
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, series: list };
    });
  };

  const handleDeleteSeries = (series: WorkSeries) => {
    if (
      series.artworks.length > 0 &&
      confirmDeleteSeriesId !== series.id
    ) {
      setConfirmDeleteSeriesId(series.id);
      window.setTimeout(() => {
        setConfirmDeleteSeriesId((cur) => (cur === series.id ? null : cur));
      }, 4000);
      return;
    }

    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.filter((s) => s.id !== series.id),
    }));
    if (activeSeriesId === series.id) {
      setActiveSeriesId(null);
      setActiveSectionIndex(0);
    }
    setConfirmDeleteSeriesId(null);
  };

  // --- Artwork (작업) CRUD inside Active Series ---

  const handleAddArtwork = (event: FormEvent) => {
    event.preventDefault();
    if (!activeSeries) return;
    const hasContent =
      artworkDraft.imageDataUrl ||
      artworkDraft.title.trim() ||
      artworkDraft.medium.trim() ||
      artworkDraft.dimensions.trim();
    if (!hasContent) return;

    const created: ArtworkItem = {
      id: createWorksId('art'),
      title: artworkDraft.title.trim() || '무제',
      imageDataUrl: artworkDraft.imageDataUrl,
      year: artworkDraft.year.trim(),
      dimensions: artworkDraft.dimensions.trim(),
      medium: artworkDraft.medium.trim(),
      description: artworkDraft.description.trim(),
    };

    const targetSeriesId = activeSeries.id;
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === targetSeriesId
          ? { ...s, artworks: [...s.artworks, created] }
          : s,
      ),
    }));

    setArtworkDraft(EMPTY_ARTWORK_DRAFT);
  };

  const handleBatchUploadArtworks = async (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (!activeSeries || files.length === 0) return;

    setIsUploading(true);
    const createdItems: ArtworkItem[] = [];
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      try {
        const dataUrl = await processImageFile(file);
        const baseName = file.name.replace(/\.[^.]+$/, '').trim();
        createdItems.push({
          id: createWorksId('art'),
          title: baseName || '무제',
          imageDataUrl: dataUrl,
          year: '',
          dimensions: '',
          medium: '',
          description: '',
        });
      } catch {
        // Skip unreadable file cleanly
      }
    }
    setIsUploading(false);

    if (createdItems.length === 0) {
      showTempNotice('업로드 가능한 이미지 파일이 없습니다.');
      return;
    }

    const targetSeriesId = activeSeries.id;
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === targetSeriesId
          ? { ...s, artworks: [...s.artworks, ...createdItems] }
          : s,
      ),
    }));
    showTempNotice(`${createdItems.length}점의 작업이 추가되었습니다.`);
  };

  const updateArtworkField = (
    seriesId: string,
    artworkId: string,
    field: keyof Omit<ArtworkItem, 'id'>,
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === seriesId
          ? {
              ...s,
              artworks: s.artworks.map((a) =>
                a.id === artworkId ? { ...a, [field]: value } : a,
              ),
            }
          : s,
      ),
    }));
  };

  const deleteArtwork = (seriesId: string, artworkId: string) => {
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) =>
        s.id === seriesId
          ? { ...s, artworks: s.artworks.filter((a) => a.id !== artworkId) }
          : s,
      ),
    }));
  };

  const moveArtwork = (
    seriesId: string,
    index: number,
    direction: -1 | 1,
  ) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => ({
      ...prev,
      series: prev.series.map((s) => {
        if (s.id !== seriesId) return s;
        const list = [...s.artworks];
        if (targetIndex < 0 || targetIndex >= list.length) return s;
        const [moved] = list.splice(index, 1);
        list.splice(targetIndex, 0, moved);
        return { ...s, artworks: list };
      }),
    }));
  };

  const handleResetAll = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh = createEmptyWorksData();
    setData(fresh);
    void saveWorksData(fresh);
    setActiveSeriesId(null);
    setActiveSectionIndex(0);
    setSeriesDraft(EMPTY_SERIES_DRAFT);
    setArtworkDraft(EMPTY_ARTWORK_DRAFT);
    setConfirmReset(false);
    setConfirmDeleteSeriesId(null);
  };

  const totalArtworkCount = data.series.reduce(
    (sum, s) => sum + s.artworks.length,
    0,
  );

  const activeLightboxArtwork =
    activeSeries && lightboxIndex !== null
      ? activeSeries.artworks[lightboxIndex] ?? null
      : null;

  return (
    <div className="fixed inset-0 z-30 overflow-hidden text-[#082d52]">
      {/* Live 3D Sky-Blue Curved Gallery Chamber Backdrop */}
      <SpatialBackdrop
        variant="works"
        scrollProgress={scrollProgress}
        activeSectionIndex={activeSectionIndex}
      />

      {/* Scrollable Semantic Spatial Gallery Layer */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative z-10 h-full w-full overflow-y-auto select-text"
      >
        {/* Top Bar Contract: 3-zone single-row luminous spatial header */}
        <header className="sticky top-0 z-20 border-b border-white/80 bg-[#edf7ff]/90 px-6 py-4 md:px-10 print:hidden">
          <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-8">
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
                aria-current="page"
                onClick={handleBackToSeriesList}
                className="text-[#082d52] underline underline-offset-4 decoration-[#0d5ca6] decoration-2 whitespace-nowrap shrink-0 cursor-pointer"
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
        <div className="mx-auto max-w-[1080px] px-5 pt-10 pb-24 md:px-10 md:pt-14 space-y-8">
          {!isLoaded ? (
            <SpatialGlassPanel
              indexLabel="02 · WORKS"
              headerRight="/works · Loading Archive"
            >
              <p className="py-8 text-sm text-[#587fa3]">
                작품 아카이브를 불러오는 중입니다.
              </p>
            </SpatialGlassPanel>
          ) : activeSeries === null ? (
            /* ============================================================
               LEVEL 1: SERIES (항목) LIST VIEW
               ============================================================ */
            <>
              {/* Hero Glass Monolith */}
              <SpatialGlassPanel
                indexLabel="02 · WORKS"
                headerRight="/works · Selected Series & Archive"
              >
                <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h1 className="font-geometric text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[#07294b] [text-wrap:balance]">
                      Works
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#2d5882]">
                      <span>시리즈별 작품 아카이브</span>
                      {data.series.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            시리즈 {data.series.length}개
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            총 작품 {totalArtworkCount}점
                          </span>
                        </>
                      )}
                    </div>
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
                      <span className="tabular-nums">
                        {formatSavedTime(data.updatedAt)}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      각 시리즈(항목)를 클릭하면 내부 작업을 업로드·편집할 수 있습니다
                    </span>
                  </div>
                )}

                {uploadNotice && (
                  <p
                    role="status"
                    className="mt-4 rounded-lg border border-[#b5dcfa] bg-[#eef7ff] px-3.5 py-2 text-xs text-[#0d5ca6]"
                  >
                    {uploadNotice}
                  </p>
                )}

                {/* Quick Series Jump Bar */}
                {data.series.length > 0 && (
                  <div className="mt-6 flex items-center gap-1.5 overflow-x-auto border-t border-[#cce6fa]/70 pt-5 print:hidden">
                    <span className="mr-1 text-[11px] font-medium text-[#4a749b] whitespace-nowrap shrink-0">
                      시리즈 바로가기
                    </span>
                    {data.series.map((series, idx) => (
                      <button
                        key={series.id}
                        type="button"
                        onClick={() => handleOpenSeries(series.id, idx)}
                        className="rounded-lg bg-white/75 px-3.5 py-2 text-xs font-medium text-[#1d4c78] hover:bg-[#0d5ca6] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span className="mr-1.5 opacity-65 tabular-nums">
                          {formatIndex(idx)}
                        </span>
                        <span>{series.title || '제목 없는 시리즈'}</span>
                        <span className="ml-1.5 opacity-70 tabular-nums">
                          {series.artworks.length}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </SpatialGlassPanel>

              {/* Series Glass Windows */}
              {data.series.length === 0 ? (
                <SpatialGlassPanel
                  indexLabel="SERIES ARCHIVE"
                  headerRight="0 Series"
                >
                  <p className="py-6 text-sm text-[#587fa3]">
                    {mode === 'edit'
                      ? '아직 등록된 시리즈가 없습니다. 아래에서 대표이미지와 설명글을 넣어 첫 시리즈를 추가해 주세요.'
                      : '등록된 작업 시리즈가 없습니다.'}
                  </p>
                </SpatialGlassPanel>
              ) : (
                data.series.map((series, idx) => (
                  <SeriesWindowCard
                    key={series.id}
                    series={series}
                    seriesIndex={idx}
                    totalSeries={data.series.length}
                    mode={mode}
                    isUploading={isUploading}
                    confirmingDelete={confirmDeleteSeriesId === series.id}
                    onOpen={() => handleOpenSeries(series.id, idx)}
                    onUpdateField={(field, value) =>
                      updateSeriesField(series.id, field, value)
                    }
                    onUploadCover={(file) =>
                      handleProcessSingleFile(file, (url) =>
                        updateSeriesField(series.id, 'coverImageDataUrl', url),
                      )
                    }
                    onMove={(dir) => moveSeries(idx, dir)}
                    onDelete={() => handleDeleteSeries(series)}
                  />
                ))
              )}

              {/* Add New Series Spatial Glass Panel (Edit Mode Only) */}
              {mode === 'edit' && (
                <SpatialGlassPanel
                  indexLabel="NEW SERIES"
                  headerRight="Add Series Window"
                  className="print:hidden"
                >
                  <form onSubmit={handleAddSeries} className="space-y-5">
                    <div className="flex items-center gap-2 text-xs font-medium text-[#154f87]">
                      <FolderPlus className="h-4 w-4" />
                      <span>새 시리즈(항목) 추가</span>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Cover Image Upload Zone */}
                      <div className="lg:col-span-5">
                        <label className="block text-[11px] font-medium text-[#35618b] mb-1.5">
                          대표이미지
                        </label>
                        <ImageDropZone
                          imageDataUrl={seriesDraft.coverImageDataUrl}
                          alt={seriesDraft.title || '새 시리즈 대표이미지'}
                          placeholderTitle="시리즈 대표이미지 업로드"
                          placeholderSub="클릭하거나 이미지를 드래그하세요"
                          isUploading={isUploading}
                          onFileSelected={(file) =>
                            handleProcessSingleFile(file, (url) =>
                              setSeriesDraft((prev) => ({
                                ...prev,
                                coverImageDataUrl: url,
                              })),
                            )
                          }
                          onClear={() =>
                            setSeriesDraft((prev) => ({
                              ...prev,
                              coverImageDataUrl: '',
                            }))
                          }
                        />
                      </div>

                      {/* Series Title, Subtitle, Description */}
                      <div className="lg:col-span-7 flex flex-col justify-between space-y-3.5">
                        <div className="space-y-3.5">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="new-series-title"
                                className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                              >
                                시리즈명 (항목명)
                              </label>
                              <input
                                id="new-series-title"
                                type="text"
                                value={seriesDraft.title}
                                onChange={(e) =>
                                  setSeriesDraft((prev) => ({
                                    ...prev,
                                    title: e.target.value,
                                  }))
                                }
                                placeholder="예: 푸른 잔상 연작"
                                className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="new-series-subtitle"
                                className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                              >
                                영문명 / 기간 (선택)
                              </label>
                              <input
                                id="new-series-subtitle"
                                type="text"
                                value={seriesDraft.subtitle}
                                onChange={(e) =>
                                  setSeriesDraft((prev) => ({
                                    ...prev,
                                    subtitle: e.target.value,
                                  }))
                                }
                                placeholder="예: Blue Afterimage, 2024–2025"
                                className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label
                              htmlFor="new-series-description"
                              className="block text-[11px] font-medium text-[#35618b] mb-1.5"
                            >
                              시리즈 설명글
                            </label>
                            <textarea
                              id="new-series-description"
                              rows={4}
                              value={seriesDraft.description}
                              onChange={(e) =>
                                setSeriesDraft((prev) => ({
                                  ...prev,
                                  description: e.target.value,
                                }))
                              }
                              placeholder="이 시리즈의 기획 의도, 조형적 특징, 작업 배경 등을 자유롭게 작성하세요."
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={isUploading}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#094782] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>시리즈 추가</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                </SpatialGlassPanel>
              )}
            </>
          ) : (
            /* ============================================================
               LEVEL 2: INSIDE SERIES — ARTWORKS EXHIBITION & UPLOAD VIEW
               ============================================================ */
            <>
              {/* Series Header Monolith */}
              <SpatialGlassPanel
                indexLabel={`SERIES ${formatIndex(activeSeriesIndex)} / ${formatIndex(data.series.length - 1)}`}
                headerRight={`${activeSeries.artworks.length} Works`}
              >
                {/* Breadcrumb & Series Switch Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#cce6fa]/75 print:hidden">
                  <button
                    type="button"
                    onClick={handleBackToSeriesList}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0d5ca6] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>전체 시리즈 목록으로</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {data.series.length > 1 && (
                      <div className="flex items-center gap-1 mr-1">
                        <button
                          type="button"
                          onClick={() => {
                            const prevIdx =
                              (activeSeriesIndex - 1 + data.series.length) %
                              data.series.length;
                            handleOpenSeries(data.series[prevIdx].id, prevIdx);
                          }}
                          aria-label="이전 시리즈"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c0dff8] bg-white/90 px-2.5 text-xs text-[#194b7a] hover:bg-white transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">이전</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextIdx =
                              (activeSeriesIndex + 1) % data.series.length;
                            handleOpenSeries(data.series[nextIdx].id, nextIdx);
                          }}
                          aria-label="다음 시리즈"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#c0dff8] bg-white/90 px-2.5 text-xs text-[#194b7a] hover:bg-white transition-colors cursor-pointer"
                        >
                          <span className="hidden sm:inline">다음</span>
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {mode === 'edit' && (
                      <button
                        type="button"
                        onClick={handleExitEditMode}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5ca6] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>편집 완료</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9defb] bg-white/90 px-3 py-2 text-xs font-medium text-[#154878] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>인쇄</span>
                    </button>
                  </div>
                </div>

                {/* Series Info: Preview vs Inline Edit */}
                {mode === 'preview' ? (
                  <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                    {activeSeries.coverImageDataUrl && (
                      <div className="lg:col-span-5">
                        <div className="overflow-hidden rounded-xl border border-[#cce4fa] bg-[#f4faff] aspect-[4/3]">
                          <img
                            src={activeSeries.coverImageDataUrl}
                            alt={activeSeries.title || '시리즈 대표이미지'}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>
                    )}
                    <div
                      className={
                        activeSeries.coverImageDataUrl
                          ? 'lg:col-span-7 space-y-4'
                          : 'lg:col-span-12 space-y-4'
                      }
                    >
                      <div>
                        <h1 className="font-geometric text-3xl sm:text-4xl font-semibold tracking-tight text-[#07294b] [text-wrap:balance]">
                          {activeSeries.title || '제목 없는 시리즈'}
                        </h1>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 text-sm text-[#35638d]">
                          {activeSeries.subtitle && (
                            <>
                              <span>{activeSeries.subtitle}</span>
                              <span aria-hidden="true">·</span>
                            </>
                          )}
                          <span className="tabular-nums">
                            수록 작품 {activeSeries.artworks.length}점
                          </span>
                        </div>
                      </div>
                      {activeSeries.description.trim() && (
                        <p className="whitespace-pre-line text-[15.5px] leading-[1.85] text-[#153e66] max-w-[66ch]">
                          {activeSeries.description}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#2b5882]/85">
                      <span className="inline-flex items-center gap-1 text-[#0d5ca6] font-medium">
                        <Check className="h-3.5 w-3.5" />
                        <span className="tabular-nums">
                          {formatSavedTime(data.updatedAt)}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        시리즈 내 작업 {activeSeries.artworks.length}점
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="lg:col-span-4">
                        <label className="block text-[11px] font-medium text-[#35618b] mb-1.5">
                          시리즈 대표이미지
                        </label>
                        <ImageDropZone
                          imageDataUrl={activeSeries.coverImageDataUrl}
                          alt={activeSeries.title || '시리즈 대표이미지'}
                          placeholderTitle="대표이미지 등록"
                          placeholderSub="클릭 또는 드래그"
                          isUploading={isUploading}
                          onFileSelected={(file) =>
                            handleProcessSingleFile(file, (url) =>
                              updateSeriesField(
                                activeSeries.id,
                                'coverImageDataUrl',
                                url,
                              ),
                            )
                          }
                          onClear={() =>
                            updateSeriesField(
                              activeSeries.id,
                              'coverImageDataUrl',
                              '',
                            )
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="active-series-title"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              시리즈명 (항목명)
                            </label>
                            <input
                              id="active-series-title"
                              type="text"
                              value={activeSeries.title}
                              onChange={(e) =>
                                updateSeriesField(
                                  activeSeries.id,
                                  'title',
                                  e.target.value,
                                )
                              }
                              placeholder="시리즈명 입력"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2 text-base font-semibold text-[#07294b] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="active-series-subtitle"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              영문명 / 기간 (선택)
                            </label>
                            <input
                              id="active-series-subtitle"
                              type="text"
                              value={activeSeries.subtitle}
                              onChange={(e) =>
                                updateSeriesField(
                                  activeSeries.id,
                                  'subtitle',
                                  e.target.value,
                                )
                              }
                              placeholder="예: 2024–2025"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2 text-sm text-[#1a4873] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="active-series-desc"
                            className="block text-[11px] font-medium text-[#35618b] mb-1"
                          >
                            시리즈 설명글
                          </label>
                          <textarea
                            id="active-series-desc"
                            rows={4}
                            value={activeSeries.description}
                            onChange={(e) =>
                              updateSeriesField(
                                activeSeries.id,
                                'description',
                                e.target.value,
                              )
                            }
                            placeholder="시리즈에 대한 설명글을 입력하세요."
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {uploadNotice && (
                  <p
                    role="status"
                    className="mt-5 rounded-lg border border-[#b5dcfa] bg-[#eef7ff] px-3.5 py-2 text-xs text-[#0d5ca6]"
                  >
                    {uploadNotice}
                  </p>
                )}
              </SpatialGlassPanel>

              {/* Upload New Artwork Panel (Edit Mode Only) */}
              {mode === 'edit' && (
                <SpatialGlassPanel
                  indexLabel="UPLOAD ARTWORK"
                  headerRight="Add Work to Series"
                  className="print:hidden"
                >
                  <form onSubmit={handleAddArtwork} className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#154f87]">
                        <Upload className="h-4 w-4" />
                        <span>이 시리즈에 새 작업 업로드</span>
                      </div>

                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#b9defb] bg-white px-3 py-1.5 text-xs font-medium text-[#154878] hover:bg-[#eef7ff] transition-colors cursor-pointer whitespace-nowrap shrink-0">
                        <Images className="h-3.5 w-3.5" />
                        <span>여러 이미지 일괄 추가</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleBatchUploadArtworks}
                          className="sr-only"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Artwork Image Upload */}
                      <div className="lg:col-span-5">
                        <label className="block text-[11px] font-medium text-[#35618b] mb-1.5">
                          작품 이미지
                        </label>
                        <ImageDropZone
                          imageDataUrl={artworkDraft.imageDataUrl}
                          alt={artworkDraft.title || '새 작품 이미지'}
                          placeholderTitle="작품 이미지 업로드"
                          placeholderSub="클릭하거나 파일을 드래그하세요"
                          isUploading={isUploading}
                          containImage
                          onFileSelected={(file) =>
                            handleProcessSingleFile(file, (url) =>
                              setArtworkDraft((prev) => ({
                                ...prev,
                                imageDataUrl: url,
                              })),
                            )
                          }
                          onClear={() =>
                            setArtworkDraft((prev) => ({
                              ...prev,
                              imageDataUrl: '',
                            }))
                          }
                        />
                      </div>

                      {/* Artwork Metadata Fields: 작품명, 제작년도, 크기, 재료, 작품설명 */}
                      <div className="lg:col-span-7 space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_120px]">
                          <div>
                            <label
                              htmlFor="draft-artwork-title"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              작품명
                            </label>
                            <input
                              id="draft-artwork-title"
                              type="text"
                              value={artworkDraft.title}
                              onChange={(e) =>
                                setArtworkDraft((prev) => ({
                                  ...prev,
                                  title: e.target.value,
                                }))
                              }
                              placeholder="예: 하늘의 단면 #01"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="draft-artwork-year"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              제작년도
                            </label>
                            <input
                              id="draft-artwork-year"
                              type="text"
                              value={artworkDraft.year}
                              onChange={(e) =>
                                setArtworkDraft((prev) => ({
                                  ...prev,
                                  year: e.target.value,
                                }))
                              }
                              placeholder="예: 2025"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="draft-artwork-dimensions"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              크기
                            </label>
                            <input
                              id="draft-artwork-dimensions"
                              type="text"
                              value={artworkDraft.dimensions}
                              onChange={(e) =>
                                setArtworkDraft((prev) => ({
                                  ...prev,
                                  dimensions: e.target.value,
                                }))
                              }
                              placeholder="예: 130.3 × 162.2 cm"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="draft-artwork-medium"
                              className="block text-[11px] font-medium text-[#35618b] mb-1"
                            >
                              재료
                            </label>
                            <input
                              id="draft-artwork-medium"
                              type="text"
                              value={artworkDraft.medium}
                              onChange={(e) =>
                                setArtworkDraft((prev) => ({
                                  ...prev,
                                  medium: e.target.value,
                                }))
                              }
                              placeholder="예: 캔버스에 유채 / Oil on canvas"
                              className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="draft-artwork-description"
                            className="block text-[11px] font-medium text-[#35618b] mb-1"
                          >
                            작품설명
                          </label>
                          <textarea
                            id="draft-artwork-description"
                            rows={3}
                            value={artworkDraft.description}
                            onChange={(e) =>
                              setArtworkDraft((prev) => ({
                                ...prev,
                                description: e.target.value,
                              }))
                            }
                            placeholder="작품에 대한 설명, 제작 노트, 설치 방식 등을 입력하세요."
                            className="w-full rounded-lg border border-[#bdddf8] bg-white px-3.5 py-2.5 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                          />
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={isUploading}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#094782] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>작업 추가</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                </SpatialGlassPanel>
              )}

              {/* Artworks Gallery (Preview) or Editable Artworks Stack (Edit) */}
              <SpatialGlassPanel
                indexLabel="ARTWORKS"
                headerRight={`${activeSeries.artworks.length} Works`}
              >
                {activeSeries.artworks.length === 0 ? (
                  <p className="py-6 text-sm text-[#587fa3]">
                    {mode === 'edit'
                      ? '아직 이 시리즈에 등록된 작업이 없습니다. 위 양식에서 작품 이미지와 정보를 업로드해 주세요.'
                      : '이 시리즈에 등록된 작업이 없습니다.'}
                  </p>
                ) : mode === 'preview' ? (
                  <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                    {activeSeries.artworks.map((artwork, artIdx) => {
                      const metaParts = [
                        artwork.year,
                        artwork.medium,
                        artwork.dimensions,
                      ].filter(Boolean);

                      return (
                        <article
                          key={artwork.id}
                          className="group flex flex-col rounded-xl border border-[#d0e7fc] bg-white/90 overflow-hidden transition-colors hover:border-[#89c7fa]"
                        >
                          <button
                            type="button"
                            onClick={() => setLightboxIndex(artIdx)}
                            aria-label={`${artwork.title || '작품'} 크게 보기`}
                            className="relative w-full aspect-[4/3] bg-[#f4faff] overflow-hidden flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0d5ca6]"
                          >
                            {artwork.imageDataUrl ? (
                              <img
                                src={artwork.imageDataUrl}
                                alt={artwork.title || '작품 이미지'}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.02]"
                              />
                            ) : (
                              <ArtworkEmptyFrame
                                index={formatIndex(artIdx)}
                                title={artwork.title || '무제'}
                              />
                            )}
                            <span
                              aria-hidden="true"
                              className="absolute right-3 bottom-3 flex h-8 w-8 items-center justify-center rounded-lg border border-white/80 bg-[#edf7ff]/90 text-[#0d5ca6] opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Maximize2 className="h-3.5 w-3.5" />
                            </span>
                          </button>

                          <div className="flex-1 p-5 space-y-2">
                            <div className="flex items-baseline justify-between gap-3">
                              <h2 className="font-geometric text-lg font-semibold text-[#07294b] [text-wrap:balance]">
                                {artwork.title || '무제'}
                              </h2>
                              <span className="text-[11px] font-medium text-[#5d86ab] tabular-nums shrink-0">
                                {formatIndex(artIdx)}
                              </span>
                            </div>

                            {metaParts.length > 0 && (
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#3b6891] tabular-nums">
                                {metaParts.map((part, pIdx) => (
                                  <span
                                    key={`${artwork.id}-meta-${pIdx}`}
                                    className="inline-flex items-center gap-2"
                                  >
                                    {pIdx > 0 && <span aria-hidden="true">·</span>}
                                    <span>{part}</span>
                                  </span>
                                ))}
                              </div>
                            )}

                            {artwork.description.trim() && (
                              <p className="pt-1.5 whitespace-pre-line text-sm leading-[1.75] text-[#224c75] line-clamp-3">
                                {artwork.description}
                              </p>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  /* Edit Mode: Editable Artwork Cards */
                  <div className="space-y-5">
                    {activeSeries.artworks.map((artwork, artIdx) => (
                      <div
                        key={artwork.id}
                        className="rounded-xl border border-[#cce4fa] bg-white p-5 space-y-4"
                      >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#e5f3fd]">
                          <span className="text-xs font-medium text-[#3b6891] tabular-nums">
                            작업 #{formatIndex(artIdx)}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                moveArtwork(activeSeries.id, artIdx, -1)
                              }
                              disabled={artIdx === 0}
                              aria-label="작업 위로 이동"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                moveArtwork(activeSeries.id, artIdx, 1)
                              }
                              disabled={artIdx === activeSeries.artworks.length - 1}
                              aria-label="작업 아래로 이동"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                deleteArtwork(activeSeries.id, artwork.id)
                              }
                              aria-label="작업 삭제"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-[#6689aa] hover:bg-[#ffefef] hover:text-[#b42c2c] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                          <div className="lg:col-span-4">
                            <ImageDropZone
                              imageDataUrl={artwork.imageDataUrl}
                              alt={artwork.title || '작품 이미지'}
                              placeholderTitle="이미지 업로드"
                              placeholderSub="클릭 또는 드래그"
                              isUploading={isUploading}
                              containImage
                              onFileSelected={(file) =>
                                handleProcessSingleFile(file, (url) =>
                                  updateArtworkField(
                                    activeSeries.id,
                                    artwork.id,
                                    'imageDataUrl',
                                    url,
                                  ),
                                )
                              }
                              onClear={() =>
                                updateArtworkField(
                                  activeSeries.id,
                                  artwork.id,
                                  'imageDataUrl',
                                  '',
                                )
                              }
                            />
                          </div>

                          <div className="lg:col-span-8 space-y-3">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_110px]">
                              <div>
                                <label
                                  htmlFor={`art-title-${artwork.id}`}
                                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                                >
                                  작품명
                                </label>
                                <input
                                  id={`art-title-${artwork.id}`}
                                  type="text"
                                  value={artwork.title}
                                  onChange={(e) =>
                                    updateArtworkField(
                                      activeSeries.id,
                                      artwork.id,
                                      'title',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="작품명 입력"
                                  className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm font-medium text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`art-year-${artwork.id}`}
                                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                                >
                                  제작년도
                                </label>
                                <input
                                  id={`art-year-${artwork.id}`}
                                  type="text"
                                  value={artwork.year}
                                  onChange={(e) =>
                                    updateArtworkField(
                                      activeSeries.id,
                                      artwork.id,
                                      'year',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="예: 2025"
                                  className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm tabular-nums text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`art-dim-${artwork.id}`}
                                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                                >
                                  크기
                                </label>
                                <input
                                  id={`art-dim-${artwork.id}`}
                                  type="text"
                                  value={artwork.dimensions}
                                  onChange={(e) =>
                                    updateArtworkField(
                                      activeSeries.id,
                                      artwork.id,
                                      'dimensions',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="예: 130.3 × 162.2 cm"
                                  className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor={`art-medium-${artwork.id}`}
                                  className="block text-[11px] font-medium text-[#35618b] mb-1"
                                >
                                  재료
                                </label>
                                <input
                                  id={`art-medium-${artwork.id}`}
                                  type="text"
                                  value={artwork.medium}
                                  onChange={(e) =>
                                    updateArtworkField(
                                      activeSeries.id,
                                      artwork.id,
                                      'medium',
                                      e.target.value,
                                    )
                                  }
                                  placeholder="예: 캔버스에 유채"
                                  className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor={`art-desc-${artwork.id}`}
                                className="block text-[11px] font-medium text-[#35618b] mb-1"
                              >
                                작품설명
                              </label>
                              <textarea
                                id={`art-desc-${artwork.id}`}
                                rows={3}
                                value={artwork.description}
                                onChange={(e) =>
                                  updateArtworkField(
                                    activeSeries.id,
                                    artwork.id,
                                    'description',
                                    e.target.value,
                                  )
                                }
                                placeholder="작품 설명을 입력하세요."
                                className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none resize-y"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SpatialGlassPanel>
            </>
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
                  htmlFor="works-edit-passcode"
                  className="text-[11px] text-[#3a658e]"
                >
                  관리자 비밀번호
                </label>
                <input
                  ref={passcodeInputRef}
                  id="works-edit-passcode"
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

      {/* Fullscreen Artwork Lightbox Modal (Preview Mode) */}
      {activeLightboxArtwork && activeSeries && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxArtwork.title || '작품 상세 보기'}
          className="fixed inset-0 z-50 flex flex-col bg-[#051a30]/94 text-white"
        >
          {/* Lightbox Top Bar */}
          <div className="flex items-center justify-between gap-4 px-5 py-4 md:px-8 border-b border-white/10 shrink-0">
            <div className="flex items-center gap-3 text-xs text-[#a9d4f7] min-w-0">
              <span className="truncate font-medium text-white">
                {activeSeries.title || 'Works'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums shrink-0">
                {lightboxIndex + 1} / {activeSeries.artworks.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="닫기"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span>닫기</span>
            </button>
          </div>

          {/* Lightbox Body */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto lg:overflow-hidden">
            {/* Image Stage */}
            <div className="relative lg:col-span-8 flex items-center justify-center p-6 md:p-10 min-h-[45vh] lg:min-h-0">
              {activeSeries.artworks.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + activeSeries.artworks.length) %
                        activeSeries.artworks.length,
                    )
                  }
                  aria-label="이전 작품"
                  className="absolute left-3 md:left-5 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#072340]/90 text-white hover:bg-[#0d437a] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}

              {activeLightboxArtwork.imageDataUrl ? (
                <img
                  src={activeLightboxArtwork.imageDataUrl}
                  alt={activeLightboxArtwork.title || '작품 이미지'}
                  referrerPolicy="no-referrer"
                  className="max-h-[74vh] max-w-full object-contain rounded-lg shadow-[0_24px_70px_rgba(0,0,0,0.45)]"
                />
              ) : (
                <div className="w-full max-w-md aspect-[4/3] rounded-xl border border-white/15 bg-[#0a2d52] flex flex-col items-center justify-center gap-2 text-[#9dcaf0]">
                  <ImagePlus className="h-8 w-8 opacity-60" />
                  <span className="text-xs">등록된 작품 이미지가 없습니다</span>
                </div>
              )}

              {activeSeries.artworks.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex + 1) % activeSeries.artworks.length,
                    )
                  }
                  aria-label="다음 작품"
                  className="absolute right-3 md:right-5 top-1/2 -translate-y-1/2 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#072340]/90 text-white hover:bg-[#0d437a] transition-colors cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Archival Wall Label Panel */}
            <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#061f39]/90 p-6 md:p-8 lg:overflow-y-auto space-y-6">
              <div>
                <p className="font-geometric text-[11px] font-semibold tracking-[0.14em] text-[#7cc4fa] uppercase tabular-nums">
                  WORK {formatIndex(lightboxIndex)}
                </p>
                <h2 className="mt-1.5 font-geometric text-2xl font-semibold text-white [text-wrap:balance]">
                  {activeLightboxArtwork.title || '무제'}
                </h2>
              </div>

              <dl className="space-y-3 border-y border-white/10 py-5 text-sm">
                {activeLightboxArtwork.year && (
                  <div className="flex gap-4">
                    <dt className="w-20 shrink-0 text-[#8abae3]">제작년도</dt>
                    <dd className="text-white tabular-nums">
                      {activeLightboxArtwork.year}
                    </dd>
                  </div>
                )}
                {activeLightboxArtwork.medium && (
                  <div className="flex gap-4">
                    <dt className="w-20 shrink-0 text-[#8abae3]">재료</dt>
                    <dd className="text-white">{activeLightboxArtwork.medium}</dd>
                  </div>
                )}
                {activeLightboxArtwork.dimensions && (
                  <div className="flex gap-4">
                    <dt className="w-20 shrink-0 text-[#8abae3]">크기</dt>
                    <dd className="text-white tabular-nums">
                      {activeLightboxArtwork.dimensions}
                    </dd>
                  </div>
                )}
                {!activeLightboxArtwork.year &&
                  !activeLightboxArtwork.medium &&
                  !activeLightboxArtwork.dimensions && (
                    <p className="text-xs text-[#8abae3]">
                      등록된 작품 제원 정보가 없습니다.
                    </p>
                  )}
              </dl>

              {activeLightboxArtwork.description.trim() && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-[#8abae3]">작품설명</h3>
                  <p className="whitespace-pre-line text-sm leading-[1.85] text-[#dceeff]">
                    {activeLightboxArtwork.description}
                  </p>
                </div>
              )}
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   SERIES WINDOW CARD (LEVEL 1)
   ============================================================ */

interface SeriesWindowCardProps {
  series: WorkSeries;
  seriesIndex: number;
  totalSeries: number;
  mode: 'edit' | 'preview';
  isUploading: boolean;
  confirmingDelete: boolean;
  onOpen: () => void;
  onUpdateField: (
    field: keyof Omit<WorkSeries, 'id' | 'artworks'>,
    value: string,
  ) => void;
  onUploadCover: (file: File) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
}

function SeriesWindowCard({
  series,
  seriesIndex,
  totalSeries,
  mode,
  isUploading,
  confirmingDelete,
  onOpen,
  onUpdateField,
  onUploadCover,
  onMove,
  onDelete,
}: SeriesWindowCardProps) {
  const idxLabel = formatIndex(seriesIndex);
  const headerRight = series.subtitle
    ? `${series.subtitle} · ${series.artworks.length} Works`
    : `${series.artworks.length} Works`;

  return (
    <SpatialGlassPanel
      id={`series-${series.id}`}
      indexLabel={`${idxLabel} · ${series.title || '제목 없는 시리즈'}`}
      headerRight={headerRight}
    >
      {mode === 'preview' ? (
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center">
          {/* Cover Image (clickable into series) */}
          <button
            type="button"
            onClick={onOpen}
            className="group lg:col-span-5 overflow-hidden rounded-xl border border-[#cce4fa] bg-[#eef7ff] aspect-[4/3] text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
          >
            {series.coverImageDataUrl ? (
              <img
                src={series.coverImageDataUrl}
                alt={series.title || '시리즈 대표이미지'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <ArtworkEmptyFrame
                index={idxLabel}
                title={series.title || '시리즈'}
              />
            )}
          </button>

          {/* Series Summary */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div>
                <button
                  type="button"
                  onClick={onOpen}
                  className="text-left font-geometric text-2xl sm:text-3xl font-semibold text-[#07294b] hover:text-[#0d5ca6] transition-colors cursor-pointer [text-wrap:balance]"
                >
                  {series.title || '제목 없는 시리즈'}
                </button>
                {series.subtitle && (
                  <p className="mt-1 text-xs text-[#4b769e]">
                    {series.subtitle}
                  </p>
                )}
              </div>

              {series.description.trim() ? (
                <p className="whitespace-pre-line text-[15px] leading-[1.85] text-[#174169] max-w-[64ch]">
                  {series.description}
                </p>
              ) : (
                <p className="text-sm text-[#6087ab]">
                  시리즈 설명이 아직 등록되지 않았습니다.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#d8ecfc] pt-4">
              <span className="text-xs text-[#4d769c] tabular-nums">
                수록 작품 {series.artworks.length}점
              </span>
              <button
                type="button"
                onClick={onOpen}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>시리즈 작품 보기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Edit Mode: Inline Series Editor + Open Series for Artwork Upload */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#d8ecfc]">
            <span className="text-xs font-medium text-[#3b6891] tabular-nums">
              시리즈 {idxLabel} · 작품 {series.artworks.length}점
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onMove(-1)}
                disabled={seriesIndex === 0}
                aria-label="시리즈 위로 이동"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMove(1)}
                disabled={seriesIndex === totalSeries - 1}
                aria-label="시리즈 아래로 이동"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onDelete}
                aria-label="시리즈 삭제"
                className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer ${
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

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label className="block text-[11px] font-medium text-[#35618b] mb-1.5">
                대표이미지
              </label>
              <ImageDropZone
                imageDataUrl={series.coverImageDataUrl}
                alt={series.title || '시리즈 대표이미지'}
                placeholderTitle="대표이미지 업로드"
                placeholderSub="클릭하거나 이미지를 드래그하세요"
                isUploading={isUploading}
                onFileSelected={onUploadCover}
                onClear={() => onUpdateField('coverImageDataUrl', '')}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`series-title-${series.id}`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      시리즈명 (항목명)
                    </label>
                    <input
                      id={`series-title-${series.id}`}
                      type="text"
                      value={series.title}
                      onChange={(e) => onUpdateField('title', e.target.value)}
                      placeholder="시리즈명 입력"
                      className="w-full rounded-lg border border-[#c6e2fa] bg-white px-3.5 py-2 text-base font-semibold text-[#07294b] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`series-sub-${series.id}`}
                      className="block text-[11px] font-medium text-[#35618b] mb-1"
                    >
                      영문명 / 기간 (선택)
                    </label>
                    <input
                      id={`series-sub-${series.id}`}
                      type="text"
                      value={series.subtitle}
                      onChange={(e) =>
                        onUpdateField('subtitle', e.target.value)
                      }
                      placeholder="예: 2024–2025"
                      className="w-full rounded-lg border border-[#c6e2fa] bg-white px-3.5 py-2 text-sm text-[#1a4873] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`series-desc-${series.id}`}
                    className="block text-[11px] font-medium text-[#35618b] mb-1"
                  >
                    시리즈 설명글
                  </label>
                  <textarea
                    id={`series-desc-${series.id}`}
                    rows={4}
                    value={series.description}
                    onChange={(e) =>
                      onUpdateField('description', e.target.value)
                    }
                    placeholder="시리즈 설명글을 입력하세요."
                    className="w-full rounded-lg border border-[#c6e2fa] bg-white px-3.5 py-2.5 text-sm leading-[1.7] text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-[#e0f0fd] pt-3">
                <button
                  type="button"
                  onClick={onOpen}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="tabular-nums">
                    시리즈 작업 관리 · 업로드 ({series.artworks.length}점)
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </SpatialGlassPanel>
  );
}

/* ============================================================
   IMAGE DROP ZONE & EMPTY ARCHITECTURAL FRAME
   ============================================================ */

interface ImageDropZoneProps {
  imageDataUrl: string;
  alt: string;
  placeholderTitle: string;
  placeholderSub: string;
  isUploading: boolean;
  containImage?: boolean;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}

function ImageDropZone({
  imageDataUrl,
  alt,
  placeholderTitle,
  placeholderSub,
  isUploading,
  containImage = false,
  onFileSelected,
  onClear,
}: ImageDropZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onFileSelected(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative overflow-hidden rounded-xl border transition-colors aspect-[4/3] ${
        isDragging
          ? 'border-[#0d5ca6] bg-[#e3f3ff]'
          : imageDataUrl
            ? 'border-[#c4e1fa] bg-[#f4faff]'
            : 'border-dashed border-[#9ccdf6] bg-[#eef7ff]/85 hover:border-[#0d5ca6]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleChange}
        className="sr-only"
      />

      {imageDataUrl ? (
        <>
          <img
            src={imageDataUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            className={`h-full w-full ${
              containImage ? 'object-contain p-2' : 'object-cover'
            }`}
          />
          <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-white/90 bg-[#f0f8ff]/95 px-2.5 py-1 text-[11px] font-medium text-[#0c4478] hover:bg-white transition-colors cursor-pointer"
            >
              이미지 변경
            </button>
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg border border-white/90 bg-[#fff3f3]/95 px-2.5 py-1 text-[11px] font-medium text-[#b42c2c] hover:bg-white transition-colors cursor-pointer"
            >
              제거
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          disabled={isUploading}
          onClick={() => inputRef.current?.click()}
          className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0d5ca6]"
        >
          <ImagePlus className="h-6 w-6 text-[#3879b3]" />
          <span className="text-xs font-medium text-[#154878]">
            {isUploading ? '이미지 처리 중...' : placeholderTitle}
          </span>
          <span className="text-[11px] text-[#5e87ac]">{placeholderSub}</span>
        </button>
      )}
    </div>
  );
}

function ArtworkEmptyFrame({ index, title }: { index: string; title: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#e7f4ff] via-[#f2f9ff] to-[#d9eeff] px-6 text-center">
      <span className="font-geometric text-[11px] font-semibold tracking-[0.18em] text-[#457cae] tabular-nums">
        ARCHIVE {index}
      </span>
      <span className="font-geometric text-base font-medium text-[#174875] line-clamp-2">
        {title}
      </span>
    </div>
  );
}
