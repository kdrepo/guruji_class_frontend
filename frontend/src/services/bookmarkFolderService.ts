const FOLDERS_STORAGE_KEY = 'guruji-bookmark-folders-v1';
const ASSIGNMENTS_STORAGE_KEY = 'guruji-bookmark-folder-assignments-v1';

export interface BookmarkFolder {
  id: string;
  name: string;
  created_at: string;
}

type FolderAssignments = Record<string, string>;

const readStorage = <T>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
};

const writeStorage = (key: string, value: unknown) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore local storage errors and keep the UI responsive.
  }
};

const createFolderId = () => {
  if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `folder-${Date.now()}`;
};

export const getBookmarkFolders = (): BookmarkFolder[] => {
  const folders = readStorage<BookmarkFolder[]>(FOLDERS_STORAGE_KEY, []);
  return Array.isArray(folders) ? folders : [];
};

export const createBookmarkFolder = (name: string): BookmarkFolder => {
  const trimmedName = String(name || '').trim();
  if (!trimmedName) {
    throw new Error('Folder name is required.');
  }

  const folders = getBookmarkFolders();
  const exists = folders.some((folder) => folder.name.toLowerCase() === trimmedName.toLowerCase());
  if (exists) {
    throw new Error('Folder name already exists.');
  }

  const newFolder: BookmarkFolder = {
    id: createFolderId(),
    name: trimmedName,
    created_at: new Date().toISOString(),
  };

  const nextFolders = [newFolder, ...folders];
  writeStorage(FOLDERS_STORAGE_KEY, nextFolders);
  return newFolder;
};

export const deleteBookmarkFolder = (folderId: string) => {
  const folders = getBookmarkFolders();
  const nextFolders = folders.filter((folder) => folder.id !== folderId);
  writeStorage(FOLDERS_STORAGE_KEY, nextFolders);
  removeFolderAssignments(folderId);
};

export const getBookmarkFolderAssignments = (): FolderAssignments => {
  const mapping = readStorage<FolderAssignments>(ASSIGNMENTS_STORAGE_KEY, {});
  return mapping && typeof mapping === 'object' ? mapping : {};
};

export const setBookmarkFolderAssignment = (bookmarkId: string, folderId?: string | null) => {
  const mapping = getBookmarkFolderAssignments();

  if (folderId) {
    mapping[String(bookmarkId)] = folderId;
  } else {
    delete mapping[String(bookmarkId)];
  }

  writeStorage(ASSIGNMENTS_STORAGE_KEY, mapping);
  return mapping;
};

export const removeFolderAssignments = (folderId: string) => {
  const mapping = getBookmarkFolderAssignments();
  let changed = false;

  Object.entries(mapping).forEach(([bookmarkId, assignedFolderId]) => {
    if (assignedFolderId === folderId) {
      delete mapping[bookmarkId];
      changed = true;
    }
  });

  if (changed) {
    writeStorage(ASSIGNMENTS_STORAGE_KEY, mapping);
  }
  return mapping;
};

export const pruneBookmarkFolderAssignments = (validBookmarkIds: string[]) => {
  const allowed = new Set(validBookmarkIds.map((id) => String(id)));
  const mapping = getBookmarkFolderAssignments();
  let changed = false;

  Object.keys(mapping).forEach((bookmarkId) => {
    if (!allowed.has(bookmarkId)) {
      delete mapping[bookmarkId];
      changed = true;
    }
  });

  if (changed) {
    writeStorage(ASSIGNMENTS_STORAGE_KEY, mapping);
  }
  return mapping;
};
