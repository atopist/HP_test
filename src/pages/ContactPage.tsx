import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { SpatialBackdrop } from '../components/SpatialBackdrop';
import { SpatialGlassPanel } from '../components/SpatialGlassPanel';
import {
  ArtistContactData,
  ContactDetailItem,
  createContactId,
  createDefaultContactData,
  loadContactData,
  resolveSafeContactHref,
  saveContactData,
} from '../types/contact';

import { MenuWindowId } from '../types/portfolio';

export type PortfolioSubpage = MenuWindowId;

interface ContactPageProps {
  onBackToSpace: () => void;
  onNavigatePage: (page: MenuWindowId) => void;
}

interface DetailDraft {
  label: string;
  value: string;
  href: string;
  note: string;
}

const EMPTY_DRAFT: DetailDraft = {
  label: '',
  value: '',
  href: '',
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

function getValuePlaceholder(label: string): string {
  const lower = label.trim().toLowerCase();
  if (lower.includes('tel') || lower.includes('phone') || lower.includes('전화')) {
    return '예: +82 10-0000-0000';
  }
  if (lower.includes('mail') || lower.includes('이메일')) {
    return '예: studio@leetaeyong.art';
  }
  if (lower.includes('sns') || lower.includes('insta')) {
    return '예: @leetaeyong.art (Instagram)';
  }
  return '연락처 또는 계정 정보 입력';
}

export function ContactPage({
  onBackToSpace,
  onNavigatePage,
}: ContactPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const passcodeInputRef = useRef<HTMLInputElement | null>(null);

  const [data, setData] = useState<ArtistContactData>(() => loadContactData());
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [draft, setDraft] = useState<DetailDraft>(EMPTY_DRAFT);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [showPasscodePrompt, setShowPasscodePrompt] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  const persistUpdate = useCallback(
    (updater: (prev: ArtistContactData) => ArtistContactData) => {
      setData((prev) => {
        const next: ArtistContactData = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        saveContactData(next);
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
  };

  const updateIntroNote = (value: string) => {
    persistUpdate((prev) => ({
      ...prev,
      introNote: value,
    }));
  };

  const updateItemField = (
    id: string,
    field: keyof Omit<ContactDetailItem, 'id'>,
    value: string,
  ) => {
    persistUpdate((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const handleAddItem = (event: FormEvent) => {
    event.preventDefault();
    const hasContent = draft.label.trim() || draft.value.trim();
    if (!hasContent) return;

    const newItem: ContactDetailItem = {
      id: createContactId(),
      label: draft.label.trim() || 'Contact',
      value: draft.value.trim(),
      href: draft.href.trim(),
      note: draft.note.trim(),
    };

    persistUpdate((prev) => ({
      ...prev,
      items: [...prev.items, newItem],
    }));
    setDraft(EMPTY_DRAFT);
  };

  const deleteItem = (id: string) => {
    persistUpdate((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    persistUpdate((prev) => {
      const list = [...prev.items];
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return { ...prev, items: list };
    });
  };

  const handleResetAll = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh = createDefaultContactData();
    setData(fresh);
    saveContactData(fresh);
    setDraft(EMPTY_DRAFT);
    setConfirmReset(false);
  };

  const handleCopy = async (id: string, text: string) => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text.trim());
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // Clipboard API unavailable in restricted context
    }
  };

  const filledPreviewItems = data.items.filter(
    (item) => item.label.trim() || item.value.trim(),
  );
  const hasAnyFilledValue = data.items.some((item) => item.value.trim());

  return (
    <div className="fixed inset-0 z-30 overflow-hidden text-[#082d52]">
      {/* Live 3D Sky-Blue Curved Glass Chamber Backdrop */}
      <SpatialBackdrop
        variant="contact"
        scrollProgress={scrollProgress}
        activeSectionIndex={0}
      />

      {/* Scrollable Semantic Spatial Contact Layer */}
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
                onClick={() => onNavigatePage('statement')}
                className="hover:text-[#082d52] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Statement
              </button>
              <button
                type="button"
                aria-current="page"
                onClick={() =>
                  scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
                }
                className="text-[#082d52] underline underline-offset-4 decoration-[#0d5ca6] decoration-2 whitespace-nowrap shrink-0 cursor-pointer"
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
            indexLabel="04 · CONTACT"
            headerRight="/contact · Studio & Inquiries"
          >
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="font-geometric text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-[#07294b] [text-wrap:balance]">
                  Contact
                </h1>
                <p className="mt-3 text-sm text-[#2d5882]">
                  전시 제안, 작품 문의 및 스튜디오 연락처
                </p>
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
                <span className="tabular-nums">세부내역 {data.items.length}건</span>
                <span aria-hidden="true">·</span>
                <span>Tel, Email, SNS 등 세부내역을 자유롭게 편집·추가할 수 있습니다</span>
              </div>
            )}
          </SpatialGlassPanel>

          {/* Single Unified Contact Details Glass Window (No Category Split) */}
          <SpatialGlassPanel
            indexLabel="DETAILS"
            headerRight="Direct Channels"
          >
            {mode === 'preview' ? (
              <div className="space-y-8">
                {data.introNote.trim() && (
                  <p className="whitespace-pre-line text-[15.5px] leading-[1.85] text-[#174169] max-w-[66ch] pb-6 border-b border-[#d6eafb]">
                    {data.introNote}
                  </p>
                )}

                {filledPreviewItems.length > 0 && hasAnyFilledValue ? (
                  <ul className="divide-y divide-[#d9ecfb]">
                    {filledPreviewItems.map((item) => {
                      const hasValue = Boolean(item.value.trim());
                      if (!hasValue) return null;
                      const safeHref = resolveSafeContactHref(item);
                      const isExternal = Boolean(
                        safeHref && /^https?:\/\//i.test(safeHref),
                      );
                      const isCopied = copiedId === item.id;

                      return (
                        <li
                          key={item.id}
                          className="grid grid-cols-1 gap-2 py-5 first:pt-0 last:pb-0 sm:grid-cols-[150px_1fr_auto] sm:items-center sm:gap-6"
                        >
                          <div className="font-geometric text-xs font-semibold tracking-wider text-[#2f608e]">
                            {item.label || 'Contact'}
                          </div>

                          <div className="min-w-0">
                            {safeHref ? (
                              <a
                                href={safeHref}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                className="inline-flex items-center gap-1.5 text-base font-medium text-[#07294b] hover:text-[#0d5ca6] hover:underline underline-offset-4 break-all transition-colors"
                              >
                                <span>{item.value}</span>
                                {isExternal && (
                                  <ArrowUpRight className="h-4 w-4 shrink-0 opacity-75" />
                                )}
                              </a>
                            ) : (
                              <div className="text-base font-medium text-[#07294b] break-all">
                                {item.value}
                              </div>
                            )}
                            {item.note.trim() && (
                              <p className="mt-1 text-xs text-[#547da3]">
                                {item.note}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center justify-start sm:justify-end print:hidden">
                            <button
                              type="button"
                              onClick={() => handleCopy(item.id, item.value)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c6e2fa] bg-white/85 px-3 py-1.5 text-xs font-medium text-[#1b4e7d] hover:bg-white hover:border-[#0d5ca6]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-[#0d5ca6]" />
                                  <span className="text-[#0d5ca6]">복사됨</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5 opacity-75" />
                                  <span>복사</span>
                                </>
                              )}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="py-4 text-sm text-[#587fa3]">
                    등록된 연락처 세부내역이 없습니다.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {/* Optional Intro / Studio Note */}
                <div>
                  <label
                    htmlFor="contact-intro-note"
                    className="block text-xs font-medium text-[#244e77] mb-1.5"
                  >
                    안내 문구 (선택)
                  </label>
                  <textarea
                    id="contact-intro-note"
                    rows={2}
                    value={data.introNote}
                    onChange={(e) => updateIntroNote(e.target.value)}
                    placeholder="예: 전시 기획, 작품 소장 및 협업 관련 문의는 아래 이메일 또는 연락처로 편하게 남겨주세요."
                    className="w-full rounded-xl border border-[#bdddf8] bg-white px-4 py-3 text-sm leading-relaxed text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none resize-y"
                  />
                </div>

                {/* Editable Contact Detail Rows */}
                <div className="space-y-3">
                  {data.items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-1 gap-2.5 rounded-xl border border-[#cce4fa] bg-white p-3.5 sm:grid-cols-[132px_1fr_1fr_auto] sm:items-start"
                    >
                      <input
                        type="text"
                        aria-label="구분"
                        value={item.label}
                        onChange={(e) =>
                          updateItemField(item.id, 'label', e.target.value)
                        }
                        placeholder="예: Tel / Email / SNS"
                        className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm font-medium text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                      />

                      <div className="space-y-1.5">
                        <input
                          type="text"
                          aria-label={`${item.label || '연락처'} 내용`}
                          value={item.value}
                          onChange={(e) =>
                            updateItemField(item.id, 'value', e.target.value)
                          }
                          placeholder={getValuePlaceholder(item.label)}
                          className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                        />
                        <input
                          type="text"
                          aria-label="비고"
                          value={item.note}
                          onChange={(e) =>
                            updateItemField(item.id, 'note', e.target.value)
                          }
                          placeholder="비고 (선택 · 예: 스튜디오 직통, 공식 인스타그램)"
                          className="w-full rounded-lg border border-transparent bg-transparent px-3 py-1 text-xs text-[#416b92] placeholder:text-[#96b6d2] focus:border-[#d6eafb] focus:bg-[#fafdff] focus:outline-none"
                        />
                      </div>

                      <input
                        type="text"
                        aria-label="연결 링크"
                        value={item.href}
                        onChange={(e) =>
                          updateItemField(item.id, 'href', e.target.value)
                        }
                        placeholder="링크 URL (선택 · https://...)"
                        className="w-full rounded-lg border border-[#d6eafb] bg-[#fafdff] px-3 py-2 text-xs text-[#1a4773] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:bg-white focus:outline-none"
                      />

                      <div className="flex items-center justify-end gap-1 pt-0.5">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="위로 이동"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === data.items.length - 1}
                          aria-label="아래로 이동"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#45729c] hover:bg-[#e7f4ff] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem(item.id)}
                          aria-label="세부내역 삭제"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6689aa] hover:bg-[#ffefef] hover:text-[#b42c2c] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Inline Add Contact Detail Form */}
                <form
                  onSubmit={handleAddItem}
                  className="rounded-xl border border-dashed border-[#9ccdf6] bg-[#eef7ff]/85 p-4 space-y-2.5"
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[132px_1fr_1fr]">
                    <div>
                      <label
                        htmlFor="draft-contact-label"
                        className="block text-[11px] font-medium text-[#35618b] mb-1"
                      >
                        구분
                      </label>
                      <input
                        id="draft-contact-label"
                        type="text"
                        value={draft.label}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, label: e.target.value }))
                        }
                        placeholder="예: Instagram, Studio"
                        className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="draft-contact-value"
                        className="block text-[11px] font-medium text-[#35618b] mb-1"
                      >
                        내용
                      </label>
                      <input
                        id="draft-contact-value"
                        type="text"
                        value={draft.value}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, value: e.target.value }))
                        }
                        placeholder="예: @leetaeyong.art / 서울시 ..."
                        className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="draft-contact-href"
                        className="block text-[11px] font-medium text-[#35618b] mb-1"
                      >
                        링크 URL (선택)
                      </label>
                      <input
                        id="draft-contact-href"
                        type="text"
                        value={draft.href}
                        onChange={(e) =>
                          setDraft((prev) => ({ ...prev, href: e.target.value }))
                        }
                        placeholder="https://..."
                        className="w-full rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-sm text-[#082d52] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      aria-label="추가 비고"
                      value={draft.note}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, note: e.target.value }))
                      }
                      placeholder="비고 (선택)"
                      className="flex-1 rounded-lg border border-[#c0dff8] bg-white px-3 py-2 text-xs text-[#194772] placeholder:text-[#89accb] focus:border-[#0d5ca6] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0d5ca6] px-4 py-2 text-xs font-medium text-white hover:bg-[#094782] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0d5ca6]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>세부내역 추가</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </SpatialGlassPanel>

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
                  htmlFor="contact-edit-passcode"
                  className="text-[11px] text-[#3a658e]"
                >
                  관리자 비밀번호
                </label>
                <input
                  ref={passcodeInputRef}
                  id="contact-edit-passcode"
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
