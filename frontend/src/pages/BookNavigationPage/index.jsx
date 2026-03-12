import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookCopy,
  ChevronDown,
  ChevronRight,
  Columns2,
  ExternalLink,
  ListTree,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  StretchVertical,
  Type,
  X,
} from 'lucide-react';
import { getBookToc, getBooks, getSubheadingDetail } from '../../services/bookNavigationService';

const toList = (value) => (Array.isArray(value) ? value : Array.isArray(value?.results) ? value.results : []);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const READER_FONTS = [
  { id: 'body', css: 'var(--font-body)', label: 'Body font' },
  { id: 'display', css: 'var(--font-display)', label: 'Display serif' },
  { id: 'classic-serif', css: 'Georgia, "Times New Roman", serif', label: 'Classic serif' },
  { id: 'mono', css: 'var(--font-mono)', label: 'Monospace' },
];

const READER_WIDTHS = [
  { id: 'narrow', value: '64ch', label: 'Narrow width' },
  { id: 'medium', value: '76ch', label: 'Medium width' },
  { id: 'wide', value: '100%', label: 'Wide width' },
];

const READER_LINE_HEIGHTS = [
  { id: 'compact', value: 1.6, label: 'Compact line height' },
  { id: 'normal', value: 1.8, label: 'Comfortable line height' },
  { id: 'airy', value: 2, label: 'Airy line height' },
];

const READER_ALIGNMENTS = [
  { id: 'left', value: 'left', label: 'Align left', Icon: AlignLeft },
  { id: 'center', value: 'center', label: 'Align center', Icon: AlignCenter },
  { id: 'right', value: 'right', label: 'Align right', Icon: AlignRight },
  { id: 'justify', value: 'justify', label: 'Justify text', Icon: AlignJustify },
];

const DEFAULT_READER_SETTINGS = {
  fontSize: 18,
  fontIndex: 0,
  widthIndex: 1,
  lineHeightIndex: 1,
  alignment: 'justify',
};

const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

const sanitizeSubheadingHtml = (rawHtml) => {
  if (typeof rawHtml !== 'string') {
    return '';
  }

  const trimmed = rawHtml.trim();
  if (!trimmed) {
    return '';
  }

  if (!trimmed.includes('<')) {
    return `<p>${escapeHtml(trimmed).replace(/\n/g, '<br />')}</p>`;
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(trimmed, 'text/html');

  const blockedTags = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta']);
  const allowedTags = new Set([
    'p',
    'br',
    'span',
    'div',
    'strong',
    'em',
    'b',
    'i',
    'u',
    's',
    'sup',
    'sub',
    'blockquote',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'a',
    'hr',
    'pre',
    'code',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ]);

  Array.from(doc.body.querySelectorAll('*')).forEach((node) => {
    const tag = node.tagName.toLowerCase();

    if (blockedTags.has(tag)) {
      node.remove();
      return;
    }

    if (!allowedTags.has(tag)) {
      node.replaceWith(...Array.from(node.childNodes));
      return;
    }

    Array.from(node.attributes).forEach((attribute) => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      const isEvent = name.startsWith('on');
      const isAllowedAttr =
        name === 'title' ||
        name === 'href' ||
        name === 'target' ||
        name === 'rel';

      if (isEvent || !isAllowedAttr) {
        node.removeAttribute(attribute.name);
        return;
      }

      if ((name === 'href' || name === 'src') && value.toLowerCase().startsWith('javascript:')) {
        node.removeAttribute(attribute.name);
      }
    });

    if (tag === 'a') {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  });

  return doc.body.innerHTML;
};

const parseLectureIdFromLink = (link) => {
  if (!link || typeof link !== 'string') {
    return null;
  }

  const lecturePathMatch = link.match(/\/lecture\/(\d+)/i);
  if (lecturePathMatch?.[1]) {
    return lecturePathMatch[1];
  }

  const queryMatch = link.match(/[?&]lecture_id=(\d+)/i);
  if (queryMatch?.[1]) {
    return queryMatch[1];
  }

  return null;
};

const normalizeYoutubeRow = (item, index, options = {}) => {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const { allowItemIdAsLecture = true } = options;

  const title =
    item.youtube_title ||
    item.lecture_title ||
    item.title ||
    item.name ||
    `Lecture ${index + 1}`;
  const link = item.youtube_url || item.url || item.link || item.href || '';
  const derivedLectureId =
    item.lecture_id ||
    item.lectureId ||
    item.lectureid ||
    (allowItemIdAsLecture ? item.id : null) ||
    parseLectureIdFromLink(link);

  if (!title && !link) {
    return null;
  }

  return {
    id: String(item.id ?? `${title}-${link}-${index}`),
    title,
    link,
    lectureId: derivedLectureId != null ? String(derivedLectureId) : null,
  };
};

const extractYoutubeRows = (subheading) => {
  if (!subheading || typeof subheading !== 'object') {
    return [];
  }

  const rows = [];
  const listCandidates = [
    subheading?.lectures,
    subheading?.youtube_videos,
    subheading?.youtube_links,
    subheading?.videos,
    subheading?.video_links,
  ];

  listCandidates.forEach((candidate) => {
    toList(candidate).forEach((item, index) => {
      const row = normalizeYoutubeRow(item, index);
      if (row) {
        rows.push(row);
      }
    });
  });

  const directRow = normalizeYoutubeRow(subheading, 0, { allowItemIdAsLecture: false });
  if (directRow && directRow.link) {
    rows.push({
      id: `direct-${subheading.id ?? directRow.id}`,
      title: directRow.title,
      link: directRow.link,
      lectureId: directRow.lectureId,
    });
  }

  const uniqueMap = new Map();
  rows.forEach((row) => {
    const key = `${row.title}::${row.link}::${row.lectureId || ''}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, row);
    }
  });

  return Array.from(uniqueMap.values());
};

const flattenSubheadings = (chapters) =>
  chapters.flatMap((chapter) =>
    toList(chapter?.subheadings).map((subheading) => ({
      ...subheading,
      chapter_title: chapter?.title,
    })),
  );

const LinkedLecturesTable = ({ rows, onOpenLecture }) => (
  <div className="overflow-x-auto">
    <table className="w-full border-collapse text-xs">
      <thead>
        <tr className="text-left">
          <th className="border-b border-[var(--color-border)] px-2 py-1.5 font-semibold">No.</th>
          <th className="border-b border-[var(--color-border)] px-2 py-1.5 font-semibold">Title</th>
          <th className="border-b border-[var(--color-border)] px-2 py-1.5 text-center font-semibold">Open</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr key={row.id} className="align-top">
            <td className="border-b border-[var(--color-border)] px-2 py-1.5 text-[var(--color-textFaint)]">
              {rowIndex + 1}
            </td>
            <td className="border-b border-[var(--color-border)] px-2 py-1.5">
              <p className="line-clamp-2">{row.title || 'Untitled lecture'}</p>
            </td>
            <td className="border-b border-[var(--color-border)] px-2 py-1.5 text-center">
              {row.lectureId ? (
                <button
                  type="button"
                  className="inline-flex h-7 w-7 items-center justify-center"
                  title="Open lecture details"
                  aria-label="Open lecture details"
                  onClick={() => onOpenLecture(row.lectureId)}
                >
                  <ExternalLink size={13} />
                </button>
              ) : (
                <span className="text-[var(--color-textFaint)]">-</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const TocChapters = ({
  chapters,
  bookId,
  activeSubheadingId,
  collapsible = false,
  expandedChapterMap = {},
  onToggleChapter,
  onCountClick,
  selectedCountSubheadingId,
}) => {
  if (chapters.length === 0) {
    return (
      <p className="text-sm text-[var(--color-textMuted)]">
        No chapters or subheadings available for this book.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {chapters.map((chapter, chapterIndex) => {
        const chapterId = String(chapter?.id ?? `chapter-${chapterIndex}`);
        const subheadings = toList(chapter?.subheadings);
        const isOpen = collapsible ? Boolean(expandedChapterMap[chapterId]) : true;

        return (
          <div key={chapterId} className="px-2 py-2">
            {collapsible ? (
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left"
                onClick={() => onToggleChapter(chapterId)}
              >
                <p className="text-sm font-semibold leading-snug">{chapter?.title || `Chapter ${chapterIndex + 1}`}</p>
                {isOpen ? (
                  <ChevronDown size={14} className="shrink-0 text-[var(--color-textFaint)]" />
                ) : (
                  <ChevronRight size={14} className="shrink-0 text-[var(--color-textFaint)]" />
                )}
              </button>
            ) : (
              <p className="text-sm font-semibold leading-snug">{chapter?.title || `Chapter ${chapterIndex + 1}`}</p>
            )}

            {isOpen ? (
              <div className="mt-1.5 space-y-1">
                {subheadings.length === 0 ? (
                  <p className="text-xs text-[var(--color-textFaint)]">No subheadings in this chapter.</p>
                ) : (
                  subheadings.map((subheading, subheadingIndex) => {
                    const subheadingId = subheading?.id != null ? String(subheading.id) : null;
                    const isActive = subheadingId != null && subheadingId === activeSubheadingId;
                    const title = subheading?.title || `Subheading ${subheadingIndex + 1}`;
                    const lectureCount = Number(subheading?.lecture_count);
                    const hasLectureCount = Number.isFinite(lectureCount) && lectureCount >= 0;
                    const isCountActive =
                      subheadingId != null && selectedCountSubheadingId != null
                        ? String(selectedCountSubheadingId) === subheadingId
                        : false;

                    if (!subheadingId) {
                      return (
                        <p
                          key={`${chapterId}-${subheadingIndex}`}
                          className="flex items-start justify-between gap-2 rounded-md px-2 py-1 text-xs text-[var(--color-textFaint)]"
                        >
                          <span className="leading-snug">{title}</span>
                          {hasLectureCount ? (
                            <span
                              className="inline-flex shrink-0 items-center justify-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none"
                              style={{
                                borderColor: 'var(--color-brand)',
                                color: 'var(--color-brandStrong)',
                                background: 'color-mix(in srgb, var(--color-brand) 18%, transparent)',
                              }}
                            >
                              {lectureCount}
                            </span>
                          ) : null}
                        </p>
                      );
                    }

                    return (
                      <div
                        key={subheadingId}
                        className="flex items-start justify-between gap-2 rounded-md px-2 py-1.5 text-xs"
                      >
                        <ChevronRight size={12} className="mt-0.5 shrink-0 text-[var(--color-textFaint)]" />
                        <span className="flex min-w-0 flex-1 items-start justify-between gap-2">
                          <Link
                            to={`/books/${bookId}/subheading/${subheadingId}`}
                            className="min-w-0 flex-1 leading-snug transition-colors hover:text-[var(--color-brandStrong)]"
                            aria-current={isActive ? 'page' : undefined}
                          >
                            {title}
                          </Link>
                          {hasLectureCount ? (
                            <button
                              type="button"
                              className="inline-flex shrink-0 items-center justify-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none transition-all hover:brightness-110 hover:shadow-sm"
                              onClick={() => onCountClick?.(subheading)}
                              title="Show linked lectures"
                              style={
                                isCountActive
                                  ? {
                                      borderColor: 'var(--color-brand)',
                                      color: 'var(--color-brandStrong)',
                                      background: 'color-mix(in srgb, var(--color-brand) 28%, transparent)',
                                    }
                                  : {
                                      borderColor: 'color-mix(in srgb, var(--color-brand) 55%, var(--color-border))',
                                      color: 'var(--color-brandStrong)',
                                      background: 'color-mix(in srgb, var(--color-brand) 16%, transparent)',
                                    }
                              }
                            >
                              {lectureCount}
                            </button>
                          ) : null}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

const BookNavigationPage = () => {
  const navigate = useNavigate();
  const { bookId, subheadingId } = useParams();

  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState('');

  const [toc, setToc] = useState(null);
  const [tocLoading, setTocLoading] = useState(false);
  const [tocError, setTocError] = useState('');

  const [subheading, setSubheading] = useState(null);
  const [subheadingLoading, setSubheadingLoading] = useState(false);
  const [subheadingError, setSubheadingError] = useState('');

  const [expandedChapterMap, setExpandedChapterMap] = useState({});
  const [selectedTocSubheading, setSelectedTocSubheading] = useState(null);
  const [selectedModalSubheading, setSelectedModalSubheading] = useState(null);
  const [isLecturesModalOpen, setIsLecturesModalOpen] = useState(false);
  const [readerSettings, setReaderSettings] = useState(DEFAULT_READER_SETTINGS);
  const [bookmarkedSubheadingIds, setBookmarkedSubheadingIds] = useState(() => {
    if (typeof window === 'undefined') {
      return [];
    }

    try {
      const raw = window.localStorage.getItem('subheading-reader-bookmarks');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  });

  const selectedBookId = bookId ? String(bookId) : '';
  const selectedSubheadingId = subheadingId ? String(subheadingId) : '';
  const isSubheadingView = Boolean(selectedBookId && selectedSubheadingId);

  const chapters = useMemo(() => toList(toc?.chapters), [toc]);
  const flatTocSubheadings = useMemo(() => flattenSubheadings(chapters), [chapters]);
  const selectedBook = useMemo(
    () => books.find((item) => String(item?.id) === selectedBookId) || null,
    [books, selectedBookId],
  );

  useEffect(() => {
    let isMounted = true;

    const fetchBooks = async () => {
      try {
        setBooksLoading(true);
        setBooksError('');
        const data = await getBooks();
        if (!isMounted) {
          return;
        }
        setBooks(toList(data));
      } catch (fetchError) {
        if (isMounted) {
          setBooksError('Failed to load books list.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setBooksLoading(false);
        }
      }
    };

    fetchBooks();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedBookId) {
      setToc(null);
      setTocError('');
      setExpandedChapterMap({});
      setSelectedTocSubheading(null);
      return;
    }

    let isMounted = true;

    const fetchToc = async () => {
      try {
        setTocLoading(true);
        setTocError('');
        const data = await getBookToc(selectedBookId);
        if (!isMounted) {
          return;
        }
        setToc(data || null);
      } catch (fetchError) {
        if (isMounted) {
          setTocError('Failed to load book table of contents.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setTocLoading(false);
        }
      }
    };

    fetchToc();
    return () => {
      isMounted = false;
    };
  }, [selectedBookId]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    window.localStorage.setItem('subheading-reader-bookmarks', JSON.stringify(bookmarkedSubheadingIds));
  }, [bookmarkedSubheadingIds]);

  useEffect(() => {
    if (isSubheadingView) {
      setSelectedTocSubheading(null);
      return;
    }

    if (flatTocSubheadings.length === 0) {
      setSelectedTocSubheading(null);
      return;
    }

    setSelectedTocSubheading((previous) => {
      if (!previous?.id) {
        return previous;
      }
      const matched = flatTocSubheadings.find((item) => String(item?.id) === String(previous.id));
      return matched || null;
    });
  }, [flatTocSubheadings, isSubheadingView]);

  useEffect(() => {
    if (!selectedSubheadingId) {
      setSubheading(null);
      setSubheadingError('');
      return;
    }

    let isMounted = true;

    const fetchSubheading = async () => {
      try {
        setSubheadingLoading(true);
        setSubheadingError('');
        const data = await getSubheadingDetail(selectedSubheadingId);
        if (!isMounted) {
          return;
        }
        setSubheading(data || null);
      } catch (fetchError) {
        if (isMounted) {
          setSubheadingError('Failed to load subheading content.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setSubheadingLoading(false);
        }
      }
    };

    fetchSubheading();
    return () => {
      isMounted = false;
    };
  }, [selectedSubheadingId]);

  useEffect(() => {
    if (!isLecturesModalOpen) {
      return undefined;
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        closeLecturesModal();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isLecturesModalOpen]);

  useEffect(() => {
    if (!isSubheadingView && isLecturesModalOpen) {
      closeLecturesModal();
    }
  }, [isLecturesModalOpen, isSubheadingView]);

  useEffect(() => {
    if (chapters.length === 0) {
      setExpandedChapterMap({});
      return;
    }

    const nextState = {};
    chapters.forEach((chapter, chapterIndex) => {
      const chapterKey = String(chapter?.id ?? `chapter-${chapterIndex}`);
      const containsSelectedSubheading = toList(chapter?.subheadings).some(
        (item) => String(item?.id) === selectedSubheadingId,
      );
      nextState[chapterKey] = containsSelectedSubheading || chapterIndex === 0;
    });
    setExpandedChapterMap(nextState);
  }, [chapters, selectedSubheadingId]);

  const toggleChapter = (chapterKey) => {
    setExpandedChapterMap((prev) => ({
      ...prev,
      [chapterKey]: !prev[chapterKey],
    }));
  };

  const breadcrumbParts = [
    subheading?.breadcrumb?.book?.title,
    subheading?.breadcrumb?.chapter?.title,
    subheading?.breadcrumb?.subheading?.title,
  ].filter(Boolean);

  const sanitizedSubheadingHtml = useMemo(
    () => sanitizeSubheadingHtml(subheading?.content),
    [subheading?.content],
  );
  const activeFont = READER_FONTS[readerSettings.fontIndex] || READER_FONTS[0];
  const activeWidth = READER_WIDTHS[readerSettings.widthIndex] || READER_WIDTHS[1];
  const activeLineHeight = READER_LINE_HEIGHTS[readerSettings.lineHeightIndex] || READER_LINE_HEIGHTS[1];
  const selectedTocYoutubeRows = useMemo(
    () => extractYoutubeRows(selectedTocSubheading),
    [selectedTocSubheading],
  );
  const selectedModalYoutubeRows = useMemo(
    () => extractYoutubeRows(selectedModalSubheading),
    [selectedModalSubheading],
  );

  const updateReaderSettings = (updater) => {
    setReaderSettings((previous) => {
      const next = typeof updater === 'function' ? updater(previous) : updater;
      return {
        ...previous,
        ...next,
      };
    });
  };

  const cycleFont = () => {
    updateReaderSettings((previous) => ({
      fontIndex: (previous.fontIndex + 1) % READER_FONTS.length,
    }));
  };

  const cycleWidth = () => {
    updateReaderSettings((previous) => ({
      widthIndex: (previous.widthIndex + 1) % READER_WIDTHS.length,
    }));
  };

  const cycleLineHeight = () => {
    updateReaderSettings((previous) => ({
      lineHeightIndex: (previous.lineHeightIndex + 1) % READER_LINE_HEIGHTS.length,
    }));
  };

  const increaseFontSize = () => {
    updateReaderSettings((previous) => ({
      fontSize: clamp(previous.fontSize + 1, 14, 28),
    }));
  };

  const decreaseFontSize = () => {
    updateReaderSettings((previous) => ({
      fontSize: clamp(previous.fontSize - 1, 14, 28),
    }));
  };

  const resetReader = () => {
    setReaderSettings(DEFAULT_READER_SETTINGS);
  };

  const readerControlButtonClass =
    'inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors hover:border-[var(--color-brand)]';
  const isReaderSubheadingBookmarked = bookmarkedSubheadingIds.includes(selectedSubheadingId);

  const toggleReaderSubheadingBookmark = () => {
    if (!selectedSubheadingId) {
      return;
    }

    setBookmarkedSubheadingIds((previous) =>
      previous.includes(selectedSubheadingId)
        ? previous.filter((id) => id !== selectedSubheadingId)
        : [...previous, selectedSubheadingId],
    );
  };

  const openLectureDetails = (lectureId) => {
    if (!lectureId) {
      return;
    }
    navigate(`/lecture/${lectureId}`);
  };

  const openLecturesModalForSubheading = (targetSubheading) => {
    setSelectedModalSubheading(targetSubheading || null);
    setIsLecturesModalOpen(Boolean(targetSubheading));
  };

  const closeLecturesModal = () => {
    setIsLecturesModalOpen(false);
    setSelectedModalSubheading(null);
  };

  return (
    <div className="space-y-5">
      <section className="surface-card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-xs uppercase tracking-widest text-[var(--color-textFaint)]">
              Knowledge Base
            </p>
            <h1 className="text-display text-3xl font-semibold">Book Navigation</h1>
            <p className="mt-2 text-sm text-[var(--color-textMuted)]">
              Browse books, open TOC, and read full subheading text.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedBookId ? (
              <Link to="/books" className="ui-button-ghost">
                <ArrowLeft size={14} />
                Books
              </Link>
            ) : null}
            <Link to="/" className="ui-button-ghost">
              <ArrowLeft size={14} />
              Home
            </Link>
          </div>
        </div>
      </section>

      {booksError ? (
        <section
          className="surface-soft p-4 text-sm"
          style={{
            borderColor: 'var(--color-error)',
            color: 'var(--color-error)',
            background: 'color-mix(in srgb, var(--color-error) 10%, transparent)',
          }}
        >
          {booksError}
        </section>
      ) : null}

      {!selectedBookId && (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
            Available Books
          </h2>
          {booksLoading ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={`book-skeleton-${index}`} className="surface-card p-4">
                  <div className="skeleton h-5 w-3/4" />
                  <div className="skeleton mt-3 h-4 w-1/2" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {books.map((book) => (
                <Link
                  key={book.id}
                  to={`/books/${book.id}`}
                  className="surface-card flex items-center justify-between gap-3 p-4 transition-colors hover:border-[var(--color-brand)]"
                >
                  <div>
                    <p className="text-sm font-semibold leading-snug">{book.title || `Book ${book.id}`}</p>
                    <p className="mt-1 text-xs text-[var(--color-textFaint)]">Open table of contents</p>
                  </div>
                  <BookCopy size={16} className="shrink-0 text-[var(--color-brandStrong)]" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {selectedBookId && !isSubheadingView && (
        <section className="surface-card p-4 md:p-5">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-[var(--color-textFaint)]">Table of Contents</p>
              <h2 className="text-xl font-semibold">
                {toc?.book?.title || selectedBook?.title || `Book ${selectedBookId}`}
              </h2>
            </div>
            <span className="status-pill !px-2 !py-1 !text-[11px]" data-status="default">
              {chapters.length} chapter{chapters.length === 1 ? '' : 's'}
            </span>
          </div>

          {tocError ? (
            <section
              className="surface-soft p-4 text-sm"
              style={{
                borderColor: 'var(--color-error)',
                color: 'var(--color-error)',
                background: 'color-mix(in srgb, var(--color-error) 10%, transparent)',
              }}
            >
              {tocError}
            </section>
          ) : null}

          {tocLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={`toc-skeleton-${index}`} className="surface-soft p-3">
                  <div className="skeleton h-4 w-1/2" />
                  <div className="skeleton mt-2 h-3 w-3/4" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="surface-soft p-3">
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--color-border)] pb-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                    TOC
                  </p>
                </div>
                <TocChapters
                  chapters={chapters}
                  bookId={selectedBookId}
                  activeSubheadingId={selectedSubheadingId}
                  collapsible
                  expandedChapterMap={expandedChapterMap}
                  onToggleChapter={toggleChapter}
                  onCountClick={setSelectedTocSubheading}
                  selectedCountSubheadingId={selectedTocSubheading?.id}
                />
              </div>

              <div className="p-0">
                {selectedTocSubheading && selectedTocYoutubeRows.length > 0 ? (
                  <LinkedLecturesTable rows={selectedTocYoutubeRows} onOpenLecture={openLectureDetails} />
                ) : (
                  <div />
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {isSubheadingView && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[290px_minmax(0,1fr)]">
          <aside className="order-2 xl:order-1">
            <div className="surface-card h-fit p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                <ListTree size={14} />
                Collapsible TOC
              </div>

              {tocLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={`toc-panel-skeleton-${index}`} className="skeleton h-10 w-full" />
                  ))}
                </div>
              ) : tocError ? (
                <p className="text-sm text-[var(--color-error)]">{tocError}</p>
              ) : (
                <TocChapters
                  chapters={chapters}
                  bookId={selectedBookId}
                  activeSubheadingId={selectedSubheadingId}
                  collapsible
                  expandedChapterMap={expandedChapterMap}
                  onToggleChapter={toggleChapter}
                  onCountClick={openLecturesModalForSubheading}
                  selectedCountSubheadingId={selectedModalSubheading?.id}
                />
              )}
            </div>
          </aside>

          <section className="order-1 space-y-4 xl:order-2">
            <div className="surface-card p-4 md:p-5">
              {breadcrumbParts.length > 0 ? (
                <nav aria-label="Subheading hierarchy" className="flex flex-wrap items-center gap-1.5 text-sm">
                  {breadcrumbParts.map((part, index) => (
                    <span key={`${part}-${index}`} className="inline-flex items-center gap-1.5">
                      {index > 0 ? <ChevronRight size={13} className="text-[var(--color-textFaint)]" /> : null}
                      <span
                        className={
                          index === breadcrumbParts.length - 1
                            ? 'font-medium text-[var(--color-textMuted)]'
                            : 'font-semibold text-[var(--color-text)]'
                        }
                      >
                        {part}
                      </span>
                    </span>
                  ))}
                </nav>
              ) : (
                <p className="text-sm text-[var(--color-textMuted)]">Subheading hierarchy unavailable.</p>
              )}
            </div>

            <article className="surface-card p-4 md:p-6">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-[var(--color-textFaint)]">
                    {/* Subheading */}
                  </p> 
                  <h2 className="text-display mt-1 text-2xl font-semibold">
                    {subheading?.title || 'Untitled subheading'}
                  </h2>
                </div>
                <span className="status-pill !px-2 !py-1 !text-[11px]" data-status="default">
                  {Number(subheading?.lecture_count) || 0} linked lectures
                </span>
              </div>

              {subheadingError ? (
                <section
                  className="surface-soft p-4 text-sm"
                  style={{
                    borderColor: 'var(--color-error)',
                    color: 'var(--color-error)',
                    background: 'color-mix(in srgb, var(--color-error) 10%, transparent)',
                  }}
                >
                  {subheadingError}
                </section>
              ) : subheadingLoading ? (
                <div className="space-y-3">
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-full" />
                  <div className="skeleton h-4 w-11/12" />
                  <div className="skeleton h-4 w-10/12" />
                </div>
              ) : (
                <div className="surface-soft p-4">
                  <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                    {/* <ScrollText size={13} /> */}
                    {/* Full Text */}
                  </div>

                  <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] pb-3">
                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title={`Decrease font size (${readerSettings.fontSize}px)`}
                      aria-label="Decrease font size"
                      onClick={decreaseFontSize}
                    >
                      <Minus size={14} />
                    </button>
                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title={`Increase font size (${readerSettings.fontSize}px)`}
                      aria-label="Increase font size"
                      onClick={increaseFontSize}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title={`Cycle font family (${activeFont.label})`}
                      aria-label="Cycle font family"
                      onClick={cycleFont}
                    >
                      <Type size={14} />
                    </button>
                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title={`Cycle line height (${activeLineHeight.label})`}
                      aria-label="Cycle line height"
                      onClick={cycleLineHeight}
                    >
                      <StretchVertical size={14} />
                    </button>
                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title={`Cycle reading width (${activeWidth.label})`}
                      aria-label="Cycle reading width"
                      onClick={cycleWidth}
                    >
                      <Columns2 size={14} />
                    </button>

                    {READER_ALIGNMENTS.map((item) => {
                      const Icon = item.Icon;
                      const isActive = readerSettings.alignment === item.value;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={readerControlButtonClass}
                          title={item.label}
                          aria-label={item.label}
                          onClick={() => updateReaderSettings({ alignment: item.value })}
                          style={
                            isActive
                              ? {
                                  borderColor: 'var(--color-brand)',
                                  color: 'var(--color-brandStrong)',
                                  background: 'color-mix(in srgb, var(--color-brand) 14%, transparent)',
                                }
                              : {}
                          }
                        >
                          <Icon size={14} />
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      className={readerControlButtonClass}
                      title="Reset reader settings"
                      aria-label="Reset reader settings"
                      onClick={resetReader}
                    >
                      <RotateCcw size={14} />
                    </button>

                    <div className="ml-auto inline-flex items-center">
                      <button
                        type="button"
                        className={readerControlButtonClass}
                        title={isReaderSubheadingBookmarked ? 'Remove bookmark' : 'Bookmark subheading'}
                        aria-label={isReaderSubheadingBookmarked ? 'Remove bookmark' : 'Bookmark subheading'}
                        onClick={toggleReaderSubheadingBookmark}
                      >
                        {isReaderSubheadingBookmarked ? (
                          <BookmarkCheck size={14} style={{ color: 'var(--color-brandStrong)' }} />
                        ) : (
                          <Bookmark size={14} />
                        )}
                      </button>
                    </div>
                  </div>

                  {sanitizedSubheadingHtml ? (
                    <div
                      className="reader-content mx-auto"
                      style={{
                        maxWidth: activeWidth.value,
                        fontFamily: activeFont.css,
                        fontSize: `${readerSettings.fontSize}px`,
                        lineHeight: activeLineHeight.value,
                        textAlign: readerSettings.alignment,
                      }}
                      dangerouslySetInnerHTML={{ __html: sanitizedSubheadingHtml }}
                    />
                  ) : (
                    <p className="text-sm text-[var(--color-textMuted)]">
                      Full text is not available for this subheading.
                    </p>
                  )}
                </div>
              )}
            </article>
          </section>
        </div>
      )}

      {isLecturesModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closeLecturesModal}
        >
          <div
            className="surface-card w-full max-w-2xl p-4 md:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3 border-b border-[var(--color-border)] pb-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--color-textFaint)]">Linked Lectures</p>
                <h3 className="mt-1 text-base font-semibold">
                  {selectedModalSubheading?.title || 'Selected subheading'}
                </h3>
              </div>
              <button
                type="button"
                className="ui-button-ghost !h-8 !w-8 !px-0 !py-0"
                aria-label="Close linked lectures modal"
                onClick={closeLecturesModal}
              >
                <X size={14} />
              </button>
            </div>

            {selectedModalYoutubeRows.length > 0 ? (
              <LinkedLecturesTable rows={selectedModalYoutubeRows} onOpenLecture={openLectureDetails} />
            ) : (
              <p className="text-sm text-[var(--color-textMuted)]">
                No linked lectures found for this subheading.
              </p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default BookNavigationPage;
