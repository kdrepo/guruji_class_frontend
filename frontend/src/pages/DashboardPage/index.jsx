import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Folder,
  FolderPlus,
  FolderX,
  LogOut,
  Mail,
  Trash2,
  UserRound,
} from 'lucide-react';
import { Loader } from '../../components/common';
import { useAuthStore } from '../../store/authStore';
import { deleteBookmark, getBookmarks } from '../../services/bookmarkService';
import {
  createBookmarkFolder,
  deleteBookmarkFolder,
  getBookmarkFolderAssignments,
  getBookmarkFolders,
  pruneBookmarkFolderAssignments,
  setBookmarkFolderAssignment,
} from '../../services/bookmarkFolderService';

const formatDate = (value) => {
  if (!value) {
    return '';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const DashboardPage = () => {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [folderError, setFolderError] = useState('');
  const [bookmarks, setBookmarks] = useState([]);
  const [folders, setFolders] = useState([]);
  const [bookmarkFolderMap, setBookmarkFolderMap] = useState({});
  const [newFolderName, setNewFolderName] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [bookmarkBusyId, setBookmarkBusyId] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/login', { replace: true });
    }
  }, [navigate, user]);

  useEffect(() => {
    if (!user) {
      return;
    }

    let isMounted = true;

    const fetchProfileData = async () => {
      try {
        setLoading(true);
        setError('');

        const bookmarkResponse = await getBookmarks();
        if (!isMounted) {
          return;
        }

        const bookmarkRows = Array.isArray(bookmarkResponse)
          ? bookmarkResponse
          : bookmarkResponse?.results || [];

        setBookmarks(bookmarkRows);
        setFolders(getBookmarkFolders());

        const sanitizedAssignments = pruneBookmarkFolderAssignments(
          bookmarkRows.map((item) => String(item.id)),
        );
        setBookmarkFolderMap(sanitizedAssignments);
      } catch (fetchError) {
        if (isMounted) {
          setError('Failed to load your profile data. Please retry.');
        }
        console.error(fetchError);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchProfileData();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const profileName = user?.name || user?.username || user?.email || 'Learner';
  const profileEmail = user?.email || '';

  const folderCounts = useMemo(() => {
    const counts = {};
    bookmarks.forEach((bookmark) => {
      const folderId = bookmarkFolderMap[String(bookmark.id)] || 'unfiled';
      counts[folderId] = (counts[folderId] || 0) + 1;
    });
    return counts;
  }, [bookmarkFolderMap, bookmarks]);

  const lastBookmarkedOn = useMemo(() => {
    const latest = [...bookmarks]
      .map((item) => item?.created_at)
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
    return formatDate(latest) || '--';
  }, [bookmarks]);

  const visibleBookmarks = useMemo(() => {
    if (activeFilter === 'all') {
      return bookmarks;
    }

    if (activeFilter === 'unfiled') {
      return bookmarks.filter((bookmark) => !bookmarkFolderMap[String(bookmark.id)]);
    }

    return bookmarks.filter(
      (bookmark) => bookmarkFolderMap[String(bookmark.id)] === activeFilter,
    );
  }, [activeFilter, bookmarkFolderMap, bookmarks]);

  const activeFilterLabel = useMemo(() => {
    if (activeFilter === 'all') {
      return 'All bookmarks';
    }
    if (activeFilter === 'unfiled') {
      return 'Unfiled';
    }
    return folders.find((folder) => folder.id === activeFilter)?.name || 'Folder';
  }, [activeFilter, folders]);

  const handleCreateFolder = () => {
    try {
      const createdFolder = createBookmarkFolder(newFolderName);
      setFolders((prev) => [createdFolder, ...prev]);
      setNewFolderName('');
      setFolderError('');
    } catch (creationError) {
      setFolderError(creationError?.message || 'Unable to create folder.');
    }
  };

  const handleDeleteFolder = (folderId) => {
    deleteBookmarkFolder(folderId);
    setFolders((prev) => prev.filter((folder) => folder.id !== folderId));
    setBookmarkFolderMap((prev) => {
      const next = { ...prev };
      Object.entries(next).forEach(([bookmarkId, mappedFolderId]) => {
        if (mappedFolderId === folderId) {
          delete next[bookmarkId];
        }
      });
      return next;
    });
    if (activeFilter === folderId) {
      setActiveFilter('all');
    }
  };

  const handleAssignFolder = (bookmarkId, folderId) => {
    const nextMap = setBookmarkFolderAssignment(bookmarkId, folderId || null);
    setBookmarkFolderMap(nextMap);
  };

  const handleRemoveBookmark = async (bookmarkId) => {
    try {
      setBookmarkBusyId(String(bookmarkId));
      await deleteBookmark(String(bookmarkId));
      setBookmarks((prev) => prev.filter((bookmark) => String(bookmark.id) !== String(bookmarkId)));
      const nextMap = setBookmarkFolderAssignment(String(bookmarkId), null);
      setBookmarkFolderMap(nextMap);
    } catch (removeError) {
      console.error(removeError);
      setError('Could not remove bookmark right now.');
    } finally {
      setBookmarkBusyId('');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  if (!user) {
    return null;
  }

  const statCards = [
    {
      label: 'Total bookmarks',
      value: bookmarks.length,
      helper: 'from backend API',
    },
    {
      label: 'Folders',
      value: folders.length,
      helper: 'custom organization',
    },
    {
      label: 'Unfiled',
      value: folderCounts.unfiled || 0,
      helper: 'needs grouping',
    },
    {
      label: 'Last saved',
      value: lastBookmarkedOn,
      helper: 'most recent bookmark',
    },
  ];

  return (
    <div className="space-y-6 md:space-y-7">
      <section className="surface-card relative overflow-hidden p-6 md:p-8">
        <div
          className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full opacity-80 blur-3xl"
          style={{
            background: 'linear-gradient(135deg, var(--color-heroStart), var(--color-heroEnd))',
          }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border"
              style={{
                borderColor: 'var(--color-border)',
                background: 'var(--color-surfaceSoft)',
                color: 'var(--color-brandStrong)',
              }}
            >
              <UserRound size={20} />
            </span>
            <div>
              <p className="text-xs uppercase tracking-widest text-[var(--color-textFaint)]">Profile</p>
              <h1 className="text-display text-3xl font-semibold">{profileName}</h1>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--color-textMuted)]">
                <Mail size={13} />
                {profileEmail || 'No email available'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button className="ui-button-ghost" onClick={() => navigate('/search')}>
              <ArrowRight size={14} />
              Explore lectures
            </button>
            <button className="ui-button-ghost" onClick={handleLogout}>
              <LogOut size={14} />
              Logout
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((item) => (
          <article key={item.label} className="surface-soft p-4">
            <p className="text-xs uppercase tracking-wide text-[var(--color-textFaint)]">{item.label}</p>
            <p className="mt-1.5 text-2xl font-semibold">{item.value}</p>
            <p className="text-xs text-[var(--color-textMuted)]">{item.helper}</p>
          </article>
        ))}
      </section>

      {error ? (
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
      ) : null}

      <section className="grid gap-5 xl:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <article className="surface-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <Folder size={15} />
              <h2 className="text-lg font-semibold">Bookmark Folders</h2>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(event) => setNewFolderName(event.target.value)}
                className="ui-input"
                placeholder="Create folder"
              />
              <button type="button" className="ui-button-primary !px-3" onClick={handleCreateFolder}>
                <FolderPlus size={14} />
              </button>
            </div>
            {folderError ? <p className="mt-2 text-xs text-[var(--color-error)]">{folderError}</p> : null}

            <div className="mt-4 space-y-2">
              <button
                type="button"
                className="surface-soft flex w-full items-center justify-between p-2.5 text-left"
                onClick={() => setActiveFilter('all')}
                style={{
                  borderColor: activeFilter === 'all' ? 'var(--color-brand)' : 'var(--color-border)',
                }}
              >
                <span className="text-sm font-medium">All bookmarks</span>
                <span className="text-xs text-[var(--color-textFaint)]">{bookmarks.length}</span>
              </button>

              <button
                type="button"
                className="surface-soft flex w-full items-center justify-between p-2.5 text-left"
                onClick={() => setActiveFilter('unfiled')}
                style={{
                  borderColor: activeFilter === 'unfiled' ? 'var(--color-brand)' : 'var(--color-border)',
                }}
              >
                <span className="text-sm font-medium">Unfiled</span>
                <span className="text-xs text-[var(--color-textFaint)]">{folderCounts.unfiled || 0}</span>
              </button>

              {folders.map((folder) => (
                <div
                  key={folder.id}
                  className="surface-soft flex items-center justify-between gap-2 p-2.5"
                  style={{
                    borderColor: activeFilter === folder.id ? 'var(--color-brand)' : 'var(--color-border)',
                  }}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => setActiveFilter(folder.id)}
                  >
                    <p className="truncate text-sm font-medium">{folder.name}</p>
                    <p className="text-xs text-[var(--color-textFaint)]">{folderCounts[folder.id] || 0} items</p>
                  </button>
                  <button
                    type="button"
                    className="ui-button-ghost !px-2 !py-1"
                    onClick={() => handleDeleteFolder(folder.id)}
                    title="Delete folder"
                  >
                    <FolderX size={13} />
                  </button>
                </div>
              ))}
            </div>
          </article>
        </aside>

        <div className="space-y-4">
          <div className="surface-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold">Saved Bookmarks</h2>
              <p className="text-sm text-[var(--color-textMuted)]">
                Filter: <span className="font-medium text-[var(--color-text)]">{activeFilterLabel}</span>
              </p>
            </div>
          </div>

          {loading ? (
            <div className="surface-card p-6">
              <Loader />
            </div>
          ) : bookmarks.length === 0 ? (
            <article className="surface-card p-6">
              <p className="font-medium">No bookmarks yet.</p>
              <p className="text-sm text-[var(--color-textMuted)]">
                Save lecture moments from Search or Lecture pages, then organize them into folders here.
              </p>
            </article>
          ) : visibleBookmarks.length === 0 ? (
            <article className="surface-card p-6">
              <p className="font-medium">No bookmarks in this view.</p>
              <p className="text-sm text-[var(--color-textMuted)]">Choose another folder or add bookmarks.</p>
            </article>
          ) : (
            <div className="surface-card overflow-x-auto p-0">
              <table className="min-w-full text-left text-sm">
                <thead
                  className="text-xs uppercase tracking-wider"
                  style={{
                    color: 'var(--color-textFaint)',
                    background: 'var(--color-surfaceSoft)',
                  }}
                >
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Note</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Folder Name</th>
                    <th className="px-4 py-3 text-center">Open</th>
                    <th className="px-4 py-3 text-center">Del</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleBookmarks.map((bookmark) => (
                    <tr key={bookmark.id} className="border-t border-[var(--color-border)] align-top">
                      <td className="px-4 py-3">
                        <p className="line-clamp-2 font-medium">
                          {bookmark.lecture_title || `Lecture ${bookmark.lecture_id}`}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-textMuted)]">
                        <p className="line-clamp-2">{bookmark.note || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-textFaint)]">
                        {formatDate(bookmark.created_at) || '--'}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          className="ui-input !h-9 !py-1 text-xs"
                          value={bookmarkFolderMap[String(bookmark.id)] || ''}
                          onChange={(event) => handleAssignFolder(String(bookmark.id), event.target.value)}
                        >
                          <option value="">Unfiled</option>
                          {folders.map((folder) => (
                            <option key={folder.id} value={folder.id}>
                              {folder.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          className="ui-button-ghost !px-2 !py-1"
                          onClick={() => navigate(`/lecture/${bookmark.lecture_id}`)}
                          aria-label="Open lecture"
                          title="Open lecture"
                        >
                          <ArrowUpRight size={14} />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          className="ui-button-ghost !px-2 !py-1"
                          onClick={() => handleRemoveBookmark(bookmark.id)}
                          disabled={bookmarkBusyId === String(bookmark.id)}
                          aria-label="Delete bookmark"
                          title="Delete bookmark"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default DashboardPage;
