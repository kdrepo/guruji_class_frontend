import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookCopy,
  CheckCircle2,
  Clock3,
  Search,
  Sparkles,
  XCircle,
  Youtube,
} from 'lucide-react';
import { getLectures } from '../../services/lectureService';
import { getBookmarks } from '../../services/bookmarkService';
import { getBooks } from '../../services/bookNavigationService';
import { useAuthStore } from '../../store/authStore';
import { useBookmarkStore } from '../../store/bookmarkStore';

const statusIconMap = {
  pending: Clock3,
  processing: Clock3,
  running: Clock3,
  completed: CheckCircle2,
  failed: XCircle,
};

const normalizeStatus = (status) => (status || 'pending').toLowerCase();
const sortByIdDesc = (items) =>
  [...items].sort((a, b) => Number(b?.id || 0) - Number(a?.id || 0));

const HomePage = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setStoreBookmarks = useBookmarkStore((state) => state.setBookmarks);

  const [searchQuery, setSearchQuery] = useState('');
  const [lectures, setLectures] = useState([]);
  const [books, setBooks] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const fetchHomeData = async () => {
      try {
        setLoading(true);
        setError('');

        const lectureRequest = getLectures({ limit: 24 });
        const booksRequest = getBooks();
        const bookmarkRequest = user ? getBookmarks() : Promise.resolve({ results: [] });
        const [lectureResponse, booksResponse, bookmarkResponse] = await Promise.all([
          lectureRequest,
          booksRequest,
          bookmarkRequest,
        ]);

        if (!isMounted) {
          return;
        }

        const lectureItems = Array.isArray(lectureResponse)
          ? lectureResponse
          : lectureResponse?.results || [];
        const bookItems = Array.isArray(booksResponse)
          ? booksResponse
          : booksResponse?.results || [];
        const bookmarkItems = Array.isArray(bookmarkResponse)
          ? bookmarkResponse
          : bookmarkResponse?.results || [];

        setLectures(lectureItems);
        setBooks(bookItems);
        setBookmarks(bookmarkItems);
        setStoreBookmarks(bookmarkItems);
      } catch (fetchError) {
        if (isMounted) {
          setError('Unable to load lectures right now. Please check backend status and try again.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchHomeData();
    return () => {
      isMounted = false;
    };
  }, [user, setStoreBookmarks]);

  const stats = useMemo(() => {
    const completedCount = lectures.filter(
      (lecture) => normalizeStatus(lecture.status) === 'completed',
    ).length;

    return [
      {
        label: 'Total lectures',
        value: lectures.length,
        helper: 'knowledge entries available',
      },
      {
        label: 'Search-ready',
        value: completedCount,
        helper: 'completed and queryable',
      },
      {
        label: 'In progress',
        value: books.length,
        helper: 'books in library',
      },
      {
        label: 'Your bookmarks',
        value: user ? bookmarks.length : '--',
        helper: user ? 'saved references' : 'login to save notes',
      },
    ];
  }, [bookmarks.length, books.length, lectures, user]);

  const recentLectures = useMemo(() => sortByIdDesc(lectures).slice(0, 3), [lectures]);
  const recentBooks = useMemo(() => sortByIdDesc(books).slice(0, 3), [books]);

  const handleSearchSubmit = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) {
      navigate('/search');
      return;
    }
    navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  const openLecture = (lectureId) => {
    navigate(`/lecture/${lectureId}`);
  };

  return (
    <div className="space-y-8 md:space-y-10">
      <section className="surface-card relative overflow-hidden p-6 md:p-10">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full opacity-80 blur-3xl"
          style={{
            background: 'linear-gradient(135deg, var(--color-heroStart), var(--color-heroEnd))',
          }}
        />
        <div className="relative grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-4">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surfaceSoft)',
                color: 'var(--color-brandStrong)',
              }}
            >
              <Sparkles size={14} />
              Sadhana-Knowledge-Base
            </span>
            <h1 className="text-display text-1xl font-semibold leading-tight md:text-5xl">
              Words of The Mother and Sri Aurobindo simplified by Guruji
            </h1>
            <p className="max-w-xl text-sm text-[var(--color-textMuted)] md:text-base">
              Whole literature of Mother and Sri Aurobindo is explained by Guruji over the years in his lectures. This platform organizes that vast knowledge into an easily searchable format, making it accessible for all seekers.
            </p>
          </div>

          <div className="surface-soft p-4 md:p-5">
            <p className="mb-3 text-sm font-medium text-[var(--color-textMuted)]">
              Search lecture title, topic, or major question
            </p>
            <form onSubmit={handleSearchSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Try: integral education, teacher role, knowledge unfolding..."
                  className="ui-input pr-12"
                />
                <Search
                  size={18}
                  className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--color-textFaint)' }}
                />
              </div>
              <button type="submit" className="ui-button-primary w-full sm:w-auto">
                Search Knowledge Base
                <ArrowRight size={16} />
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <article key={stat.label} className="surface-soft p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--color-textFaint)]">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
            <p className="text-xs text-[var(--color-textMuted)]">{stat.helper}</p>
          </article>
        ))}
      </section>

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

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-display text-2xl font-semibold">Recent Lectures</h2>
            <p className="text-sm text-[var(--color-textMuted)]">
              They will appear here as they are added to the knowledge base
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {loading &&
            Array.from({ length: 3 }).map((_, index) => (
              <article key={`lecture-skeleton-${index}`} className="surface-card p-5">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton mt-4 h-6 w-4/5" />
                <div className="skeleton mt-2 h-4 w-2/3" />
                <div className="skeleton mt-6 h-10 w-full rounded-full" />
              </article>
            ))}

          {!loading && recentLectures.length === 0 && (
            <article className="surface-card p-6 md:col-span-2 xl:col-span-3">
              <p className="font-medium">No lectures found yet.</p>
              <p className="text-sm text-[var(--color-textMuted)]">
                Once your backend contains completed lectures, they will appear here automatically.
              </p>
            </article>
          )}

          {!loading &&
            recentLectures.map((lecture) => {
              const status = normalizeStatus(lecture.status);
              const StatusIcon = statusIconMap[status] || Sparkles;

              return (
                <article key={lecture.id} className="surface-card flex h-full flex-col p-5">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="status-pill" data-status={status}>
                      <StatusIcon size={13} className="mr-1" />
                      {status}
                    </span>
                    {lecture.youtube_url ? (
                      <a
                        href={lecture.youtube_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--color-textMuted)' }}
                      >
                        <Youtube size={14} />
                        Source
                      </a>
                    ) : null}
                  </div>

                  <h3 className="text-lg font-semibold leading-snug">{lecture.title || 'Untitled lecture'}</h3>
                  <p className="mt-2 text-sm text-[var(--color-textMuted)]">
                    Lecture ID: {lecture.id}
                  </p>

                  <div className="mt-auto pt-5">
                    <button onClick={() => openLecture(lecture.id)} className="ui-button-ghost w-full">
                      Open Lecture
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-display text-2xl font-semibold">Recent Books</h2>
            <p className="text-sm text-[var(--color-textMuted)]">
              Last 3 books added to the knowledge base
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {loading &&
            Array.from({ length: 3 }).map((_, index) => (
              <article key={`book-skeleton-${index}`} className="surface-card p-5">
                <div className="skeleton h-4 w-2/5" />
                <div className="skeleton mt-4 h-6 w-5/6" />
                <div className="skeleton mt-2 h-4 w-1/3" />
                <div className="skeleton mt-6 h-10 w-full rounded-full" />
              </article>
            ))}

          {!loading && recentBooks.length === 0 && (
            <article className="surface-card p-6 md:col-span-2 xl:col-span-3">
              <p className="font-medium">No books found yet.</p>
              <p className="text-sm text-[var(--color-textMuted)]">
                Books will appear here once available from the backend.
              </p>
            </article>
          )}

          {!loading &&
            recentBooks.map((book) => (
              <article key={book.id} className="surface-card flex h-full flex-col p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="status-pill" data-status="default">
                    <BookCopy size={13} className="mr-1" />
                    Book
                  </span>
                </div>

                <h3 className="text-lg font-semibold leading-snug">{book.title || 'Untitled book'}</h3>
                <p className="mt-2 text-sm text-[var(--color-textMuted)]">
                  Book ID: {book.id}
                </p>

                <div className="mt-auto pt-5">
                  <button onClick={() => navigate(`/books/${book.id}`)} className="ui-button-ghost w-full">
                    Open TOC
                    <ArrowRight size={15} />
                  </button>
                </div>
              </article>
            ))}
        </div>
      </section>

    </div>
  );
};

export default HomePage;
