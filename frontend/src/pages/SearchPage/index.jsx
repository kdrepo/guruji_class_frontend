import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CircleHelp,
  Check,
  ExternalLink,
  Filter,
  Layers3,
  ListFilter,
  MessageSquareQuote,
  Search,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  X,
} from 'lucide-react';
import { searchLectures } from '../../services/searchService';
import { addBookmark, deleteBookmark, getBookmarks } from '../../services/bookmarkService';
import { useAuthStore } from '../../store/authStore';

const BOOK_OPTIONS = [
  { id: '1', name: 'Collected Works of Sri Aurobindo' },
  { id: '2', name: 'Essays on the Gita' },
  { id: '3', name: 'Letters on Yoga' },
  { id: '4', name: 'Savitri' },
  { id: '5', name: 'The Human Cycle' },
  { id: '6', name: 'The Ideal of Human Unity' },
  { id: '7', name: 'The Life Divine' },
  { id: '8', name: 'The Mother' },
  { id: '9', name: 'The Synthesis of Yoga' },
];

const AUTHOR_OPTIONS = [
  { id: 'author-1', name: 'Mother' },
  { id: 'author-2', name: 'Sri Aurobindo' },
];

const scopeConfig = [
  { key: 'in_topics', label: 'Topics' },
  { key: 'in_questions', label: 'Questions' },
  { key: 'in_concepts', label: 'Concepts' },
  { key: 'in_summary', label: 'Summary' },
  { key: 'in_book_text', label: 'Book Text' },
];

const SCORE_TOOLTIP_TEXT = [
  '0.90+ -> extremely close',
  '0.80-0.89 -> strong semantic match',
  '0.70-0.79 -> loose conceptual match',
  '0.60-0.69 -> weak match',
].join('\n');

const truthy = new Set(['1', 'true', 'yes', 'on']);

const parseBooleanParam = (value, fallback) => {
  if (value == null) {
    return fallback;
  }
  return truthy.has(String(value).toLowerCase());
};

const parseCsvParam = (value) =>
  (value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const clampLimit = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 20;
  }
  return Math.min(100, Math.max(10, parsed));
};

const clampScore = (value) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 0.76;
  }
  return Math.min(1, Math.max(0, parsed));
};

const extractVideoId = (url) => {
  if (!url) {
    return null;
  }
  const match = url.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/ ]{11})/,
  );
  return match ? match[1] : null;
};

const parseClockTimestamp = (value) => {
  if (value == null) {
    return null;
  }

  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }

  const raw = String(value).trim();
  if (!raw) {
    return null;
  }

  if (/^\d+$/.test(raw)) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  const parts = raw
    .split(':')
    .map((part) => Number(part))
    .filter((part) => Number.isFinite(part));

  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }

  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }

  return null;
};

const getTimestampSeconds = (item) => {
  const candidates = [item?.timestamp_start, item?.timestamp, item?.start_time];
  for (const value of candidates) {
    const seconds = parseClockTimestamp(value);
    if (seconds != null) {
      return seconds;
    }
  }
  return null;
};

const formatTimestamp = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '--:--';
  }

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

const defaultFormState = {
  q: '',
  selectedBookIds: [],
  selectedAuthors: [],
  min_score: 0.76,
  limit: 20,
  page: 1,
  in_topics: true,
  in_questions: true,
  in_concepts: true,
  in_summary: true,
  in_book_text: false,
};

const readStateFromParams = (searchParams) => ({
  q: (searchParams.get('q') || '').trim(),
  selectedBookIds: parseCsvParam(searchParams.get('books')),
  selectedAuthors: parseCsvParam(searchParams.get('authors')),
  min_score: clampScore(searchParams.get('min_score') ?? 0.76),
  page: Math.max(1, Number(searchParams.get('page')) || 1),
  limit: clampLimit(searchParams.get('limit') || 20),
  in_topics: parseBooleanParam(searchParams.get('in_topics'), true),
  in_questions: parseBooleanParam(searchParams.get('in_questions'), true),
  in_concepts: parseBooleanParam(searchParams.get('in_concepts'), true),
  in_summary: parseBooleanParam(searchParams.get('in_summary'), true),
  in_book_text: parseBooleanParam(searchParams.get('in_book_text'), false),
});

const SearchPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);

  const [form, setForm] = useState(defaultFormState);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });
  const [activeResult, setActiveResult] = useState(null);
  const [modalSeekSeconds, setModalSeekSeconds] = useState(0);
  const [modalShouldAutoplay, setModalShouldAutoplay] = useState(false);
  const [bookmarkMap, setBookmarkMap] = useState({});
  const [bookmarkBusy, setBookmarkBusy] = useState(false);

  const urlState = useMemo(() => readStateFromParams(searchParams), [searchParams]);
  const totalPages = Math.max(1, Math.ceil((meta.total || 0) / (meta.limit || 20)));

  const sortedBooks = useMemo(
    () => [...BOOK_OPTIONS].sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );
  const sortedAuthors = useMemo(
    () => [...AUTHOR_OPTIONS].sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );

  const allBookIds = useMemo(() => sortedBooks.map((item) => item.id), [sortedBooks]);
  const allAuthorNames = useMemo(() => sortedAuthors.map((item) => item.name), [sortedAuthors]);

  const isAllBooksSelected =
    allBookIds.length > 0 && allBookIds.every((bookId) => form.selectedBookIds.includes(bookId));
  const isAllAuthorsSelected =
    allAuthorNames.length > 0 &&
    allAuthorNames.every((authorName) => form.selectedAuthors.includes(authorName));

  useEffect(() => {
    setForm(urlState);
  }, [urlState]);

  useEffect(() => {
    if (!urlState.q) {
      setResults([]);
      setMeta({ page: 1, limit: urlState.limit || 20, total: 0 });
      setError('');
      return;
    }

    let isMounted = true;

    const fetchResults = async () => {
      try {
        setLoading(true);
        setError('');

        const payload = {
          q: urlState.q,
          page: urlState.page,
          limit: urlState.limit,
          min_score: clampScore(urlState.min_score),
        };

        if (urlState.selectedBookIds.length > 0) {
          payload.books = urlState.selectedBookIds.join(',');
        }
        if (urlState.selectedAuthors.length > 0) {
          payload.authors = urlState.selectedAuthors.join(',');
        }

        scopeConfig.forEach(({ key }) => {
          if (urlState[key]) {
            payload[key] = true;
          }
        });

        const response = await searchLectures(payload);
        if (!isMounted) {
          return;
        }

        setResults(Array.isArray(response?.results) ? response.results : []);
        setMeta({
          page: Number(response?.page) || urlState.page,
          limit: Number(response?.limit) || urlState.limit,
          total: Number(response?.total) || 0,
        });
      } catch (fetchError) {
        if (isMounted) {
          setError('Search request failed. Please check backend status and filter values.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchResults();
    return () => {
      isMounted = false;
    };
  }, [urlState]);

  useEffect(() => {
    if (!activeResult) {
      return undefined;
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setActiveResult(null);
        setModalSeekSeconds(0);
        setModalShouldAutoplay(false);
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [activeResult]);

  useEffect(() => {
    if (!user) {
      setBookmarkMap({});
      return;
    }

    let isMounted = true;

    const fetchBookmarks = async () => {
      try {
        const response = await getBookmarks();
        if (!isMounted) {
          return;
        }

        const rows = Array.isArray(response) ? response : response?.results || [];
        const nextMap = {};
        rows.forEach((item) => {
          if (item?.lecture_id != null) {
            nextMap[String(item.lecture_id)] = item;
          }
        });
        setBookmarkMap(nextMap);
      } catch (fetchError) {
        console.error(fetchError);
      }
    };

    fetchBookmarks();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const activeVideoId = useMemo(
    () => extractVideoId(activeResult?.youtube_url),
    [activeResult?.youtube_url],
  );
  const activeVideoEmbedUrl = useMemo(() => {
    if (!activeVideoId) {
      return null;
    }
    const params = new URLSearchParams({
      autoplay: modalShouldAutoplay ? '1' : '0',
      rel: '0',
      modestbranding: '1',
    });
    if (modalSeekSeconds > 0) {
      params.set('start', String(modalSeekSeconds));
    }
    return `https://www.youtube.com/embed/${activeVideoId}?${params.toString()}`;
  }, [activeVideoId, modalSeekSeconds, modalShouldAutoplay]);
  const activeBookmark = activeResult ? bookmarkMap[String(activeResult.lecture_id)] : null;
  const isActiveBookmarked = Boolean(activeBookmark);
  const filteredResults = useMemo(
    () => results.filter((item) => Number(item?.score || 0) >= clampScore(form.min_score)),
    [results, form.min_score],
  );

  const updateUrlFromForm = (nextForm, forcePage) => {
    const params = new URLSearchParams();
    const normalizedLimit = clampLimit(nextForm.limit);
    const normalizedPage = Math.max(1, forcePage || nextForm.page || 1);

    if (nextForm.q.trim()) {
      params.set('q', nextForm.q.trim());
    }
    if (nextForm.selectedBookIds.length > 0) {
      params.set('books', nextForm.selectedBookIds.join(','));
    }
    if (nextForm.selectedAuthors.length > 0) {
      params.set('authors', nextForm.selectedAuthors.join(','));
    }
    params.set('min_score', clampScore(nextForm.min_score).toFixed(2));

    params.set('page', String(normalizedPage));
    params.set('limit', String(normalizedLimit));

    scopeConfig.forEach(({ key }) => {
      if (nextForm[key]) {
        params.set(key, 'true');
      }
    });

    setSearchParams(params);
  };

  const toggleItem = (items, value) => {
    if (items.includes(value)) {
      return items.filter((item) => item !== value);
    }
    return [...items, value];
  };

  const handleQuerySubmit = (event) => {
    event.preventDefault();
    updateUrlFromForm({ ...form, page: 1 }, 1);
  };

  const handleApplyFilters = () => {
    updateUrlFromForm({ ...form, page: 1 }, 1);
  };

  const handleResetFilters = () => {
    const resetState = { ...defaultFormState, q: form.q };
    setForm(resetState);
    updateUrlFromForm(resetState, 1);
  };

  const handlePageChange = (nextPage) => {
    if (!form.q || nextPage < 1 || nextPage > totalPages) {
      return;
    }
    const nextState = { ...form, page: nextPage };
    setForm(nextState);
    updateUrlFromForm(nextState, nextPage);
  };

  const handleTimestampJump = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return;
    }
    setModalSeekSeconds(Math.floor(seconds));
    setModalShouldAutoplay(true);
  };

  const toggleBookmarkByLectureId = async (lectureId) => {
    if (!user || bookmarkBusy) {
      return;
    }

    const normalizedLectureId = String(lectureId);
    const existingBookmark = bookmarkMap[normalizedLectureId];

    try {
      setBookmarkBusy(true);
      if (existingBookmark) {
        await deleteBookmark(String(existingBookmark.id));
        setBookmarkMap((prev) => {
          const next = { ...prev };
          delete next[normalizedLectureId];
          return next;
        });
      } else {
        const created = await addBookmark(normalizedLectureId);
        setBookmarkMap((prev) => ({
          ...prev,
          [normalizedLectureId]: created,
        }));
      }
    } catch (bookmarkError) {
      console.error(bookmarkError);
    } finally {
      setBookmarkBusy(false);
    }
  };

  const handleBookmarkToggle = async () => {
    if (!activeResult) {
      return;
    }
    await toggleBookmarkByLectureId(activeResult.lecture_id);
  };

  return (
    <div className="space-y-5">
      <section className="surface-card p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="mb-1 text-xs uppercase tracking-widest text-[var(--color-textFaint)]">
              Semantic Search
            </p>
            <h1 className="text-display text-3xl font-semibold">Central Knowledge Search</h1>
            <p className="mt-2 text-sm text-[var(--color-textMuted)]">
              Get access to the entire knowledge base
            </p>
          </div>
          <Link to="/" className="ui-button-ghost">
            <ArrowRight size={14} />
            Back to Home
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[262px_minmax(0,1fr)]">
        <aside>
          <div className="surface-card p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Filter size={15} />
              Filters
            </div>

            <div className="my-5 h-px bg-[var(--color-border)]" />

            <div className="mb-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                    Min Lecture Score
                  </label>
                  <span
                    className="inline-flex cursor-help items-center text-[var(--color-textFaint)]"
                    title={SCORE_TOOLTIP_TEXT}
                    aria-label="Score match legend"
                  >
                    <CircleHelp size={13} />
                  </span>
                </div>
                <span className="text-xs font-semibold text-[var(--color-brandStrong)]">
                  {clampScore(form.min_score).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={form.min_score}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    min_score: clampScore(event.target.value),
                  }))
                }
                className="w-full accent-[var(--color-brand)]"
                title={SCORE_TOOLTIP_TEXT}
              />
              <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--color-textFaint)]">
                {/* <span>0.00</span>
                <span>1.00</span> */}
              </div>
            </div>

            <div className="my-5 h-px bg-[var(--color-border)]" />
            
           
            {/* <div className="w-full my-5 h-px bg-gradient-to-r from-transparent via-[var(--color-border)] to-transparent" /> */}

            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                <SlidersHorizontal size={14} />
                Scope
              </div>
              <div className="space-y-2">
                {scopeConfig.map((scope) => (
                  <button
                    key={scope.key}
                    type="button"
                    className="surface-soft w-full p-2.5 text-left transition-colors hover:border-[var(--color-brand)]"
                    onClick={() => setForm((prev) => ({ ...prev, [scope.key]: !prev[scope.key] }))}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{scope.label}</span>
                      {form[scope.key] ? (
                        <ToggleRight size={22} style={{ color: 'var(--color-brandStrong)' }} />
                      ) : (
                        <ToggleLeft size={22} style={{ color: 'var(--color-textFaint)' }} />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="my-5 h-px bg-[var(--color-border)]" />
            

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                  Books
                </p>
                <button
                  type="button"
                  className="ui-button-ghost !px-2.5 !py-1.5 text-xs"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      selectedBookIds: isAllBooksSelected ? [] : allBookIds,
                    }))
                  }
                >
                  {isAllBooksSelected ? 'Clear all' : 'Select all'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {sortedBooks.map((book) => {
                  const selected = form.selectedBookIds.includes(book.id);
                  return (
                    <button
                      key={book.id}
                      type="button"
                      className="surface-soft flex items-center gap-2 px-2.5 py-2 text-left text-xs transition-colors hover:border-[var(--color-brand)]"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          selectedBookIds: toggleItem(prev.selectedBookIds, book.id),
                        }))
                      }
                      title={book.name}
                    >
                      <span
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                        style={{
                          borderColor: selected ? 'var(--color-brand)' : 'var(--color-border)',
                          background: selected
                            ? 'color-mix(in srgb, var(--color-brand) 20%, transparent)'
                            : 'var(--color-surface)',
                          color: 'var(--color-brandStrong)',
                        }}
                      >
                        {selected ? <Check size={11} /> : null}
                      </span>
                      <span className="truncate">{book.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-5 h-px bg-[var(--color-border)]" />

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                  Authors
                </p>
                <button
                  type="button"
                  className="ui-button-ghost !px-2.5 !py-1.5 text-xs"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      selectedAuthors: isAllAuthorsSelected ? [] : allAuthorNames,
                    }))
                  }
                >
                  {isAllAuthorsSelected ? 'Clear all' : 'Select all'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {sortedAuthors.map((author) => {
                  const selected = form.selectedAuthors.includes(author.name);
                  return (
                    <button
                      key={author.id}
                      type="button"
                      className="surface-soft flex items-center gap-2 px-2.5 py-2 text-left text-xs transition-colors hover:border-[var(--color-brand)]"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          selectedAuthors: toggleItem(prev.selectedAuthors, author.name),
                        }))
                      }
                    >
                      <span
                        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                        style={{
                          borderColor: selected ? 'var(--color-brand)' : 'var(--color-border)',
                          background: selected
                            ? 'color-mix(in srgb, var(--color-brand) 20%, transparent)'
                            : 'var(--color-surface)',
                          color: 'var(--color-brandStrong)',
                        }}
                      >
                        {selected ? <Check size={11} /> : null}
                      </span>
                      <span className="truncate">{author.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-5 h-px bg-[var(--color-border)]" />

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--color-textFaint)]">
                Results per page
              </label>
              <select
                value={form.limit}
                onChange={(event) => setForm((prev) => ({ ...prev, limit: clampLimit(event.target.value) }))}
                className="ui-input"
              >
                {[10, 20, 30, 50, 100].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 flex gap-2">
              <button type="button" className="ui-button-primary flex-1" onClick={handleApplyFilters}>
                Apply
              </button>
              <button type="button" className="ui-button-ghost" onClick={handleResetFilters}>
                Reset
              </button>
            </div>
          </div>
        </aside>

        <section className="space-y-4">
          <form onSubmit={handleQuerySubmit} className="surface-card p-4 md:p-5">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
              Search Query
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  value={form.q}
                  onChange={(event) => setForm((prev) => ({ ...prev, q: event.target.value }))}
                  className="ui-input pr-10"
                  placeholder="Search by topic, question, concept, summary..."
                  required
                />
                <Search
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-textFaint)]"
                />
              </div>
              <button type="submit" className="ui-button-primary">
                Search
              </button>
            </div>
          </form>

          {urlState.q && (
            <div className="surface-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-[var(--color-textMuted)]">
                  Query: <span className="font-semibold text-[var(--color-text)]">"{urlState.q}"</span>
                </p>
                <p className="text-sm text-[var(--color-textMuted)]">
                  Page {meta.page} of {totalPages} | Total: {meta.total}
                </p>
              </div>
            </div>
          )}

          {!urlState.q && (
            <div className="surface-card p-6">
              <p className="text-sm text-[var(--color-textMuted)]">
                Enter a query above, then refine using filters on the left.
              </p>
            </div>
          )}

          {loading && (
            <div className="surface-card p-5">
              <div className="skeleton h-5 w-1/3" />
              <div className="skeleton mt-3 h-4 w-4/5" />
              <div className="skeleton mt-2 h-4 w-2/3" />
            </div>
          )}

          {error && (
            <section
              className="surface-soft p-4 text-sm"
              style={{
                borderColor: 'var(--color-error)',
                color: 'var(--color-error)',
                background: 'color-mix(in srgb, var(--color-error) 10%, transparent)',
              }}
            >
              {error}
            </section>
          )}

          {!loading && !error && urlState.q && filteredResults.length === 0 && (
            <div className="surface-card p-6">
              <h3 className="font-semibold">No results found</h3>
              <p className="mt-1 text-sm text-[var(--color-textMuted)]">
                {results.length > 0
                  ? `All matches are below score ${clampScore(form.min_score).toFixed(2)}. Lower the score filter.`
                  : 'Try broader query text or loosen filters.'}
              </p>
            </div>
          )}

          {!loading &&
            !error &&
            filteredResults.map((item) => (
              <article key={item.lecture_id} className="surface-card p-3">
                {(() => {
                  const summaryText =
                    item.summary?.[0]?.summary_text ||
                    'Summary not available for this result.';
                  const topics = (item.topics || [])
                    .map((topic) => topic?.topic)
                    .filter(Boolean);
                  const questions = (item.questions || [])
                    .map((question) => question?.question)
                    .filter(Boolean);
                  const cardBookmark = bookmarkMap[String(item.lecture_id)];
                  const isCardBookmarked = Boolean(cardBookmark);

                  return (
                    <>
                      <div className="rounded-md px-1 py-1 shadow-[0_1px_2px_rgba(15,23,42,0.06)]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="status-pill !px-2 !py-0.5 !text-[10px]" data-status="completed">
                            <Layers3 size={11} className="mr-1" />
                            Score {(item.score || 0).toFixed(2)}
                          </span>
                          {item.breadcrumbs?.book ? (
                            <p className="line-clamp-1 text-[11px] text-[var(--color-textFaint)]">
                              {item.breadcrumbs.book}
                              {item.breadcrumbs.chapter ? ` > ${item.breadcrumbs.chapter}` : ''}
                              {item.breadcrumbs.subheading ? ` > ${item.breadcrumbs.subheading}` : ''}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="-mx-3 mt-2 h-px bg-[var(--color-border)] shadow-[0_1px_1px_rgba(15,23,42,0.05)]" />

                      <h3 className="mt-2 line-clamp-1 text-sm font-semibold">{item.lecture_title}</h3>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                            <ListFilter size={10} />
                            Topics
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {topics.length > 0 ? (
                              topics.slice(0, 8).map((topic, index) => (
                                <span
                                  key={`topic-pill-${item.lecture_id}-${index}`}
                                  className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] leading-4"
                                  style={{
                                    borderColor: 'var(--color-brand)',
                                    color: 'var(--color-brandStrong)',
                                    background: 'color-mix(in srgb, var(--color-brand) 18%, transparent)',
                                  }}
                                  title={topic}
                                >
                                  <span className="line-clamp-1">{topic}</span>
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-[var(--color-textFaint)]">No topics</span>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                            <MessageSquareQuote size={10} />
                            Questions
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {questions.length > 0 ? (
                              questions.slice(0, 8).map((question, index) => (
                                <span
                                  key={`question-pill-${item.lecture_id}-${index}`}
                                  className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] leading-4"
                                  style={{
                                    borderColor: '#2f6fa4',
                                    color: '#245986',
                                    background: 'color-mix(in srgb, #2f6fa4 16%, transparent)',
                                  }}
                                  title={question}
                                >
                                  <span className="line-clamp-1">{question}</span>
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-[var(--color-textFaint)]">No questions</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="-mx-3 mt-4 h-px bg-[var(--color-border)] shadow-[0_1px_1px_rgba(15,23,42,0.05)]" />

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {item.youtube_url ? (
                            <a
                              href={item.youtube_url}
                              target="_blank"
                              rel="noreferrer"
                              className="ui-button-ghost !px-2 !py-1"
                              title="Open on YouTube"
                              aria-label="Open on YouTube"
                            >
                              <ExternalLink size={13} />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            className="ui-button-ghost !px-2 !py-1"
                            onClick={() => toggleBookmarkByLectureId(item.lecture_id)}
                            title={
                              user
                                ? isCardBookmarked
                                  ? 'Remove bookmark'
                                  : 'Bookmark lecture'
                                : 'Login to bookmark'
                            }
                            aria-label={isCardBookmarked ? 'Remove bookmark' : 'Bookmark lecture'}
                            disabled={!user || bookmarkBusy}
                          >
                            {isCardBookmarked ? (
                              <BookmarkCheck size={14} style={{ color: 'var(--color-brandStrong)' }} />
                            ) : (
                              <Bookmark size={14} />
                            )}
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            className="ui-button-ghost !px-2.5 !py-1 !text-xs"
                            onClick={() => {
                              setModalSeekSeconds(0);
                              setModalShouldAutoplay(false);
                              setActiveResult({
                                lecture_id: item.lecture_id,
                                lecture_title: item.lecture_title,
                                summary: summaryText,
                                breadcrumbs: item.breadcrumbs,
                                youtube_url: item.youtube_url,
                                topics: item.topics || [],
                                questions: item.questions || [],
                              });
                            }}
                          >
                            Quick view
                          </button>
                          <button
                            className="ui-button-primary !px-2.5 !py-1 !text-xs"
                            onClick={() => navigate(`/lecture/${item.lecture_id}`)}
                          >
                            Open lecture
                          </button>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </article>
            ))}

          {activeResult ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onClick={() => {
                setActiveResult(null);
                setModalSeekSeconds(0);
                setModalShouldAutoplay(false);
              }}
            >
              <div className="surface-card w-full max-w-xl p-4" onClick={(event) => event.stopPropagation()}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                      Quick View
                    </p>
                    <h3 className="mt-1 text-base font-semibold">{activeResult.lecture_title}</h3>
                    {activeResult.breadcrumbs?.book ? (
                      <p className="mt-1 text-xs text-[var(--color-textFaint)]">
                        {activeResult.breadcrumbs.book}
                        {activeResult.breadcrumbs.chapter ? ` > ${activeResult.breadcrumbs.chapter}` : ''}
                        {activeResult.breadcrumbs.subheading ? ` > ${activeResult.breadcrumbs.subheading}` : ''}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="ui-button-ghost !px-2 !py-1"
                    onClick={() => {
                      setActiveResult(null);
                      setModalSeekSeconds(0);
                      setModalShouldAutoplay(false);
                    }}
                    aria-label="Close summary"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="mt-3 overflow-hidden rounded-lg border border-[var(--color-border)]">
                  {activeVideoEmbedUrl ? (
                    <iframe
                      title={`Quick view video ${activeResult.lecture_title}`}
                      src={activeVideoEmbedUrl}
                      className="aspect-video w-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="flex aspect-video items-center justify-center bg-[var(--color-surfaceMuted)] text-sm text-[var(--color-textFaint)]">
                      Video unavailable
                    </div>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                      <ListFilter size={11} />
                      Topics
                    </p>
                    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
                      {(activeResult.topics || []).length > 0 ? (
                        (activeResult.topics || []).map((topic, index) => {
                          const timestamp = getTimestampSeconds(topic);
                          const timestampLabel = topic?.timestamp_start || formatTimestamp(timestamp);
                          return (
                            <button
                              key={`quick-topic-${activeResult.lecture_id}-${index}`}
                              type="button"
                              className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-1 text-[10px] leading-4"
                              style={{
                                borderColor: 'var(--color-brand)',
                                color: 'var(--color-brandStrong)',
                                background: 'color-mix(in srgb, var(--color-brand) 18%, transparent)',
                              }}
                              onClick={() => handleTimestampJump(timestamp)}
                              title={topic?.topic || ''}
                            >
                              <span className="font-semibold">{timestampLabel}</span>
                              <span className="line-clamp-1">{topic?.topic || 'Topic'}</span>
                            </button>
                          );
                        })
                      ) : (
                        <span className="text-xs text-[var(--color-textFaint)]">No topics</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-textFaint)]">
                      <MessageSquareQuote size={11} />
                      Questions
                    </p>
                    <div className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
                      {(activeResult.questions || []).length > 0 ? (
                        (activeResult.questions || []).map((question, index) => {
                          const timestamp = getTimestampSeconds(question);
                          const timestampLabel = question?.timestamp_start || formatTimestamp(timestamp);
                          return (
                            <button
                              key={`quick-question-${activeResult.lecture_id}-${index}`}
                              type="button"
                              className="inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-1 text-[10px] leading-4"
                              style={{
                                borderColor: '#2f6fa4',
                                color: '#245986',
                                background: 'color-mix(in srgb, #2f6fa4 16%, transparent)',
                              }}
                              onClick={() => handleTimestampJump(timestamp)}
                              title={question?.question || ''}
                            >
                              <span className="font-semibold">{timestampLabel}</span>
                              <span className="line-clamp-1">{question?.question || 'Question'}</span>
                            </button>
                          );
                        })
                      ) : (
                        <span className="text-xs text-[var(--color-textFaint)]">No questions</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  <button
                    className="ui-button-primary !px-2.5 !py-1 !text-xs"
                    onClick={() => {
                      navigate(`/lecture/${activeResult.lecture_id}`);
                      setActiveResult(null);
                      setModalSeekSeconds(0);
                      setModalShouldAutoplay(false);
                    }}
                  >
                    Open lecture
                  </button>
                  <button
                    type="button"
                    className="ui-button-ghost !px-2.5 !py-1"
                    onClick={handleBookmarkToggle}
                    title={user ? (isActiveBookmarked ? 'Remove bookmark' : 'Bookmark lecture') : 'Login to bookmark'}
                    disabled={!user || bookmarkBusy}
                  >
                    {isActiveBookmarked ? (
                      <BookmarkCheck size={15} style={{ color: 'var(--color-brandStrong)' }} />
                    ) : (
                      <Bookmark size={15} />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {!loading && !error && urlState.q && meta.total > 0 && (
            <div className="surface-card flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-[var(--color-textMuted)]">
                Page {meta.page} of {totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  className="ui-button-ghost"
                  onClick={() => handlePageChange(meta.page - 1)}
                  disabled={meta.page <= 1}
                >
                  Previous
                </button>
                <button
                  className="ui-button-ghost"
                  onClick={() => handlePageChange(meta.page + 1)}
                  disabled={meta.page >= totalPages}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default SearchPage;
