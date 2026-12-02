/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertCircle, Loader2, Menu, NotebookPen, Plus, Search, X } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { EmptyState } from './components/EmptyState';
import { LoginScreen } from './components/LoginScreen';
import { NoteCard } from './components/NoteCard';
import { NoteEditorModal } from './components/NoteEditorModal';
import { RegisterScreen } from './components/RegisterScreen';
import { Sidebar } from './components/Sidebar';
import {
  assignTagToNoteInDb,
  createNoteInDb,
  createTagInDb,
  deleteNoteInDb,
  deleteTagInDb,
  fetchUserWorkspace,
  removeTagFromNoteInDb,
  renameTagInDb,
  updateNoteInDb,
} from './lib/notesApi';
import { supabase } from './lib/supabase';
import { NavFilter, Note, Tag } from './types/note';
import { stripHtml } from './utils/noteHelpers';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [prefilledEmail, setPrefilledEmail] = useState('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const suppressAutoLoginRef = useRef(false);

  const [notes, setNotes] = useState<Note[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isCreatingNote, setIsCreatingNote] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavFilter>('all');
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [notePendingDelete, setNotePendingDelete] = useState<Note | null>(null);
  const [tagPendingDelete, setTagPendingDelete] = useState<Tag | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Restore Supabase Auth session and listen for changes
  useEffect(() => {
    if (!supabase) {
      setIsCheckingSession(false);
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!isMounted) return;
      if (error) {
        console.error('Failed to restore session:', error.message);
      }
      setSession(data.session ?? null);
      setIsCheckingSession(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      if (suppressAutoLoginRef.current) {
        return;
      }
      setSession(nextSession);
      setIsCheckingSession(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const currentUserId = session?.user?.id ?? null;

  const loadWorkspace = useCallback(async (userId: string) => {
    setIsLoadingData(true);
    setDataError(null);
    try {
      const workspace = await fetchUserWorkspace(userId);
      setNotes(workspace.notes);
      setTags(workspace.tags);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? `Could not load your notes: ${err.message}`
          : 'Could not load your notes from Supabase.'
      );
      setNotes([]);
      setTags([]);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  // Load authenticated user's notes and tags, and clear state on logout/account switch
  useEffect(() => {
    setNotes([]);
    setTags([]);
    setSelectedTagId(null);
    setSearchQuery('');
    setEditingNoteId(null);
    setNotePendingDelete(null);
    setTagPendingDelete(null);
    setActiveNav('all');
    setDataError(null);

    if (!currentUserId) {
      setIsLoadingData(false);
      return;
    }

    let isActive = true;
    setIsLoadingData(true);

    fetchUserWorkspace(currentUserId)
      .then((workspace) => {
        if (!isActive) return;
        setNotes(workspace.notes);
        setTags(workspace.tags);
      })
      .catch((err) => {
        if (!isActive) return;
        setDataError(
          err instanceof Error
            ? `Could not load your notes: ${err.message}`
            : 'Could not load your notes from Supabase.'
        );
      })
      .finally(() => {
        if (!isActive) return;
        setIsLoadingData(false);
      });

    return () => {
      isActive = false;
    };
  }, [currentUserId]);

  const counts = useMemo(() => {
    const activeNotes = notes.filter((note) => !note.isArchived);
    return {
      all: activeNotes.length,
      favorites: activeNotes.filter((note) => note.isFavorite).length,
      archive: notes.filter((note) => note.isArchived).length,
    };
  }, [notes]);

  const tagCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tag of tags) {
      map[tag.id] = notes.filter(
        (note) =>
          !note.isArchived && note.tags.some((assigned) => assigned.id === tag.id)
      ).length;
    }
    return map;
  }, [notes, tags]);

  const selectedTag = useMemo(
    () => tags.find((tag) => tag.id === selectedTagId) ?? null,
    [tags, selectedTagId]
  );

  const filteredNotes = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return notes
      .filter((note) => {
        if (selectedTagId) {
          if (note.isArchived) return false;
          const matchesTag = note.tags.some((t) => t.id === selectedTagId);
          if (!matchesTag) return false;
        } else if (activeNav === 'all') {
          if (note.isArchived) return false;
        } else if (activeNav === 'favorites') {
          if (note.isArchived || !note.isFavorite) return false;
        } else if (activeNav === 'archive') {
          if (!note.isArchived) return false;
        }

        if (!query) return true;

        const titleMatch = note.title.toLowerCase().includes(query);
        const contentMatch = stripHtml(note.content).toLowerCase().includes(query);
        return titleMatch || contentMatch;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [notes, activeNav, selectedTagId, searchQuery]);

  const activeEditingNote = useMemo(
    () => notes.find((note) => note.id === editingNoteId) ?? null,
    [notes, editingNoteId]
  );

  const pageTitle = useMemo(() => {
    if (selectedTag) return `#${selectedTag.name}`;
    if (activeNav === 'favorites') return 'Favorites';
    if (activeNav === 'archive') return 'Archive';
    return 'All Notes';
  }, [activeNav, selectedTag]);

  const handleCreateNote = async () => {
    if (!currentUserId || isCreatingNote) return;

    setIsCreatingNote(true);
    setDataError(null);
    try {
      const createdNote = await createNoteInDb(currentUserId, {
        isFavorite: activeNav === 'favorites',
        initialTag: selectedTag,
      });

      if (activeNav === 'archive') {
        setActiveNav('all');
      }

      setNotes((prev) => [createdNote, ...prev]);
      setEditingNoteId(createdNote.id);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Failed to create a new note.'
      );
    } finally {
      setIsCreatingNote(false);
    }
  };

  const handleSaveNoteContent = useCallback(
    async (id: string, updates: { title?: string; content?: string }) => {
      if (!currentUserId) {
        throw new Error('You must be logged in to save notes.');
      }

      const updatedAt = await updateNoteInDb(currentUserId, id, updates);
      setNotes((prev) =>
        prev.map((note) =>
          note.id === id ? { ...note, ...updates, updatedAt } : note
        )
      );
    },
    [currentUserId]
  );

  const handleToggleFavorite = async (id: string) => {
    if (!currentUserId) return;
    const target = notes.find((note) => note.id === id);
    if (!target) return;

    const nextFavorite = !target.isFavorite;
    setDataError(null);
    try {
      const updatedAt = await updateNoteInDb(currentUserId, id, {
        is_favorite: nextFavorite,
      });
      setNotes((prev) =>
        prev.map((note) =>
          note.id === id
            ? { ...note, isFavorite: nextFavorite, updatedAt }
            : note
        )
      );
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Failed to update favorite status.'
      );
    }
  };

  const handleToggleArchive = async (id: string) => {
    if (!currentUserId) return;
    const target = notes.find((note) => note.id === id);
    if (!target) return;

    const nextArchived = !target.isArchived;
    setDataError(null);
    try {
      const updatedAt = await updateNoteInDb(currentUserId, id, {
        is_archived: nextArchived,
      });
      setNotes((prev) =>
        prev.map((note) =>
          note.id === id
            ? { ...note, isArchived: nextArchived, updatedAt }
            : note
        )
      );
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Failed to update archive status.'
      );
    }
  };

  const handleCloseEditor = async () => {
    if (activeEditingNote && currentUserId) {
      const isEmpty =
        activeEditingNote.title.trim() === '' &&
        stripHtml(activeEditingNote.content) === '' &&
        activeEditingNote.tags.length === 0;

      if (isEmpty) {
        try {
          await deleteNoteInDb(currentUserId, activeEditingNote.id);
          setNotes((prev) =>
            prev.filter((note) => note.id !== activeEditingNote.id)
          );
        } catch (err) {
          setDataError(
            err instanceof Error
              ? err.message
              : 'Failed to clean up empty note.'
          );
        }
      }
    }
    setEditingNoteId(null);
  };

  const handleConfirmDeleteNote = async () => {
    if (!notePendingDelete || !currentUserId) return;
    const idToDelete = notePendingDelete.id;
    setDataError(null);

    try {
      await deleteNoteInDb(currentUserId, idToDelete);
      setNotes((prev) => prev.filter((note) => note.id !== idToDelete));
      if (editingNoteId === idToDelete) {
        setEditingNoteId(null);
      }
      setNotePendingDelete(null);
    } catch (err) {
      setNotePendingDelete(null);
      setDataError(
        err instanceof Error ? err.message : 'Failed to delete note.'
      );
    }
  };

  const handleCreateTag = async (name: string): Promise<void> => {
    if (!currentUserId) {
      throw new Error('You must be logged in to create tags.');
    }

    const createdTag = await createTagInDb(currentUserId, name);
    setTags((prev) =>
      [...prev, createdTag].sort((a, b) => a.name.localeCompare(b.name))
    );
  };

  const handleRenameTag = async (tagId: string, name: string): Promise<void> => {
    if (!currentUserId) {
      throw new Error('You must be logged in to rename tags.');
    }

    const updatedTag = await renameTagInDb(currentUserId, tagId, name);
    setTags((prev) =>
      prev
        .map((tag) => (tag.id === tagId ? updatedTag : tag))
        .sort((a, b) => a.name.localeCompare(b.name))
    );
    setNotes((prev) =>
      prev.map((note) => ({
        ...note,
        tags: note.tags.map((tag) => (tag.id === tagId ? updatedTag : tag)),
      }))
    );
  };

  const handleConfirmDeleteTag = async () => {
    if (!tagPendingDelete || !currentUserId) return;
    const idToDelete = tagPendingDelete.id;
    setDataError(null);

    try {
      await deleteTagInDb(currentUserId, idToDelete);
      setTags((prev) => prev.filter((tag) => tag.id !== idToDelete));
      setNotes((prev) =>
        prev.map((note) => ({
          ...note,
          tags: note.tags.filter((tag) => tag.id !== idToDelete),
        }))
      );
      if (selectedTagId === idToDelete) {
        setSelectedTagId(null);
      }
      setTagPendingDelete(null);
    } catch (err) {
      setTagPendingDelete(null);
      setDataError(
        err instanceof Error ? err.message : 'Failed to delete tag.'
      );
    }
  };

  const handleAssignTagToNote = async (
    noteId: string,
    tagNameOrId: { tagId?: string; name?: string }
  ): Promise<void> => {
    if (!currentUserId) {
      throw new Error('You must be logged in to assign tags.');
    }

    const targetNote = notes.find((note) => note.id === noteId);
    if (!targetNote || targetNote.userId !== currentUserId) {
      throw new Error('Note not found or does not belong to your account.');
    }

    let tagToAssign: Tag | undefined;

    if (tagNameOrId.tagId) {
      tagToAssign = tags.find(
        (tag) => tag.id === tagNameOrId.tagId && tag.userId === currentUserId
      );
    } else if (tagNameOrId.name) {
      const existing = tags.find(
        (tag) =>
          tag.userId === currentUserId &&
          tag.name.toLowerCase() === tagNameOrId.name!.toLowerCase()
      );
      if (existing) {
        tagToAssign = existing;
      } else {
        const created = await createTagInDb(currentUserId, tagNameOrId.name);
        setTags((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
        );
        tagToAssign = created;
      }
    }

    if (!tagToAssign || tagToAssign.userId !== currentUserId) {
      throw new Error('Selected tag does not belong to your account.');
    }

    if (targetNote.tags.some((t) => t.id === tagToAssign.id)) {
      return;
    }

    await assignTagToNoteInDb(noteId, tagToAssign.id);

    const assignedTag = tagToAssign;
    setNotes((prev) =>
      prev.map((note) => {
        if (note.id !== noteId) return note;
        if (note.tags.some((t) => t.id === assignedTag.id)) return note;
        return {
          ...note,
          tags: [...note.tags, assignedTag],
        };
      })
    );
  };

  const handleRemoveTagFromNote = async (
    noteId: string,
    tagId: string
  ): Promise<void> => {
    if (!currentUserId) {
      throw new Error('You must be logged in to remove tags.');
    }

    const targetNote = notes.find((note) => note.id === noteId);
    if (!targetNote || targetNote.userId !== currentUserId) {
      throw new Error('Note not found or does not belong to your account.');
    }

    await removeTagFromNoteInDb(noteId, tagId);
    setNotes((prev) =>
      prev.map((note) =>
        note.id === noteId
          ? { ...note, tags: note.tags.filter((t) => t.id !== tagId) }
          : note
      )
    );
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedTagId(null);
  };

  const handleLogout = async () => {
    if (!supabase) return;
    setIsLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setDataError(`Logout failed: ${error.message}`);
        return;
      }
      setEditingNoteId(null);
      setNotePendingDelete(null);
      setTagPendingDelete(null);
      setNotes([]);
      setTags([]);
      setPrefilledEmail('');
      setAuthView('login');
      setAuthNotice('You have been logged out.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] text-[#252430] flex flex-col items-center justify-center px-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAE5FC] text-[#5B48C7]">
          <NotebookPen className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="mt-4 flex items-center gap-2 text-sm font-medium text-[#5E5A6E]">
          <Loader2 className="h-4 w-4 animate-spin text-[#5B48C7]" aria-hidden="true" />
          <span>Loading Memo...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    if (authView === 'register') {
      return (
        <RegisterScreen
          onRegisterStart={() => {
            suppressAutoLoginRef.current = true;
          }}
          onRegisterError={() => {
            suppressAutoLoginRef.current = false;
          }}
          onRegisterSuccess={(registeredEmail, message) => {
            suppressAutoLoginRef.current = false;
            setSession(null);
            setPrefilledEmail(registeredEmail);
            setAuthNotice(message);
            setAuthView('login');
          }}
          onSwitchToLogin={() => {
            suppressAutoLoginRef.current = false;
            setAuthNotice(null);
            setAuthView('login');
          }}
        />
      );
    }

    return (
      <LoginScreen
        initialEmail={prefilledEmail}
        initialMessage={authNotice}
        onSwitchToRegister={() => {
          setAuthNotice(null);
          setPrefilledEmail('');
          setAuthView('register');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#252430] lg:flex">
      {/* Left Sidebar */}
      <Sidebar
        activeNav={activeNav}
        selectedTagId={selectedTagId}
        allTags={tags}
        counts={counts}
        tagCounts={tagCounts}
        isOpenMobile={isMobileSidebarOpen}
        isCreatingNote={isCreatingNote}
        userEmail={session.user.email}
        isLoggingOut={isLoggingOut}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectNav={setActiveNav}
        onSelectTag={setSelectedTagId}
        onCreateNote={() => void handleCreateNote()}
        onCreateTag={handleCreateTag}
        onRenameTag={handleRenameTag}
        onRequestDeleteTag={setTagPendingDelete}
        onLogout={() => void handleLogout()}
      />

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
          {/* Header & Search */}
          <header className="mb-8 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="lg:hidden flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E5E0D5] bg-[#FFFDF9] text-[#4B485A] hover:bg-[#F3EFE7] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-baseline gap-3">
                    <h1 className="font-['Plus_Jakarta_Sans'] text-2xl sm:text-3xl font-bold tracking-tight text-[#1F1E28] truncate">
                      {pageTitle}
                    </h1>
                    <span className="text-sm text-[#7E7A8E] tabular-nums whitespace-nowrap">
                      {filteredNotes.length}{' '}
                      {filteredNotes.length === 1 ? 'note' : 'notes'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={isCreatingNote}
                onClick={() => void handleCreateNote()}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-[#6452D6] px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#5342C0] disabled:opacity-65 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{isCreatingNote ? 'Creating...' : 'New'}</span>
              </button>
            </div>

            {/* Search bar */}
            <div className="relative max-w-xl">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8A9D]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes by title or content..."
                aria-label="Search notes"
                className="w-full rounded-xl border border-[#E6E0D4] bg-[#FFFDF9] py-2.5 pl-10 pr-10 text-sm text-[#252430] placeholder:text-[#9692A5] transition-colors duration-150 focus:border-[#7B6BE0] focus:outline-none focus:ring-2 focus:ring-[#EAE5FC]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#8A8699] hover:bg-[#F1EDE4] hover:text-[#3E3C4C] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </header>

          {/* Database error banner */}
          {dataError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-[#F2CACA] bg-[#FDF2F2] px-4 py-3 text-sm text-[#9E2E2E]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{dataError}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {currentUserId && (
                  <button
                    type="button"
                    onClick={() => void loadWorkspace(currentUserId)}
                    className="text-xs font-semibold underline cursor-pointer"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDataError(null)}
                  aria-label="Dismiss error"
                  className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[#F7E0E0] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Loading State, Notes Grid, or Empty State */}
          {isLoadingData ? (
            <div
              aria-label="Loading notes"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="h-48 rounded-2xl border border-[#E7E2D8] bg-[#FFFDF9] p-5"
                >
                  <div className="h-5 w-2/3 rounded-md bg-[#EFEBE2]" />
                  <div className="mt-4 space-y-2">
                    <div className="h-3.5 w-full rounded bg-[#F3EFE7]" />
                    <div className="h-3.5 w-5/6 rounded bg-[#F3EFE7]" />
                  </div>
                  <div className="mt-10 pt-3.5 border-t border-[#EFEBE2]">
                    <div className="h-3 w-24 rounded bg-[#F3EFE7]" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredNotes.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onOpen={(selected) => setEditingNoteId(selected.id)}
                  onToggleFavorite={(id) => void handleToggleFavorite(id)}
                  onToggleArchive={(id) => void handleToggleArchive(id)}
                  onRequestDelete={setNotePendingDelete}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              activeNav={activeNav}
              selectedTag={selectedTag}
              searchQuery={searchQuery}
              onClearFilters={handleClearFilters}
              onCreateNote={() => void handleCreateNote()}
            />
          )}
        </div>
      </main>

      {/* Rich-text Note Editor Modal */}
      {activeEditingNote && (
        <NoteEditorModal
          key={activeEditingNote.id}
          note={activeEditingNote}
          availableTags={tags}
          isConfirmDeleteOpen={notePendingDelete !== null}
          onClose={() => void handleCloseEditor()}
          onSaveNoteContent={handleSaveNoteContent}
          onToggleFavorite={handleToggleFavorite}
          onToggleArchive={handleToggleArchive}
          onAssignTag={handleAssignTagToNote}
          onRemoveTag={handleRemoveTagFromNote}
          onRequestDelete={setNotePendingDelete}
        />
      )}

      {/* Delete Note Confirmation Modal */}
      <ConfirmDialog
        isOpen={notePendingDelete !== null}
        title="Delete this note?"
        message={
          notePendingDelete?.title.trim()
            ? `"${notePendingDelete.title.trim()}" will be permanently removed.`
            : 'This untitled note will be permanently removed.'
        }
        confirmLabel="Delete Note"
        onConfirm={() => void handleConfirmDeleteNote()}
        onCancel={() => setNotePendingDelete(null)}
      />

      {/* Delete Tag Confirmation Modal */}
      <ConfirmDialog
        isOpen={tagPendingDelete !== null}
        title={tagPendingDelete ? `Delete tag #${tagPendingDelete.name}?` : 'Delete tag?'}
        message="This will remove the tag from your notes. Your notes themselves will not be deleted."
        confirmLabel="Delete Tag"
        onConfirm={() => void handleConfirmDeleteTag()}
        onCancel={() => setTagPendingDelete(null)}
      />
    </div>
  );
}
