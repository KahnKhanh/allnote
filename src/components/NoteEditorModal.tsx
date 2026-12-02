import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  Bold,
  Check,
  Italic,
  List,
  Loader2,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { Note, SaveStatus, Tag } from '../types/note';
import { formatNoteDate, sanitizeNoteHtml } from '../utils/noteHelpers';

interface NoteEditorModalProps {
  note: Note;
  availableTags: Tag[];
  isConfirmDeleteOpen: boolean;
  onClose: () => void;
  onSaveNoteContent: (
    id: string,
    updates: { title?: string; content?: string }
  ) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
  onToggleArchive: (id: string) => Promise<void>;
  onAssignTag: (noteId: string, tagNameOrId: { tagId?: string; name?: string }) => Promise<void>;
  onRemoveTag: (noteId: string, tagId: string) => Promise<void>;
  onRequestDelete: (note: Note) => void;
}

export function NoteEditorModal({
  note,
  availableTags,
  isConfirmDeleteOpen,
  onClose,
  onSaveNoteContent,
  onToggleFavorite,
  onToggleArchive,
  onAssignTag,
  onRemoveTag,
  onRequestDelete,
}: NoteEditorModalProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingUpdatesRef = useRef<{ title?: string; content?: string }>({});

  const [draftTitle, setDraftTitle] = useState(note.title);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [editorError, setEditorError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [isTagBusy, setIsTagBusy] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    list: false,
  });

  // Load note HTML into the contentEditable area when switching notes
  useEffect(() => {
    setDraftTitle(note.title);
    setSaveStatus('saved');
    setEditorError(null);
    pendingUpdatesRef.current = {};

    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeNoteHtml(note.content);
    }

    if (!note.title && !note.content) {
      titleInputRef.current?.focus();
    }

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, [note.id]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    const updates = pendingUpdatesRef.current;
    if (updates.title === undefined && updates.content === undefined) {
      return;
    }

    pendingUpdatesRef.current = {};
    setSaveStatus('saving');
    setEditorError(null);

    try {
      await onSaveNoteContent(note.id, updates);
      setSaveStatus('saved');
    } catch (err) {
      pendingUpdatesRef.current = { ...updates, ...pendingUpdatesRef.current };
      setSaveStatus('error');
      setEditorError(
        err instanceof Error ? err.message : 'Failed to save changes to Supabase.'
      );
    }
  }, [note.id, onSaveNoteContent]);

  const scheduleSave = useCallback(
    (updates: { title?: string; content?: string }) => {
      pendingUpdatesRef.current = { ...pendingUpdatesRef.current, ...updates };
      setSaveStatus('saving');
      setEditorError(null);

      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }

      saveTimerRef.current = setTimeout(() => {
        void flushPendingSave();
      }, 450);
    },
    [flushPendingSave]
  );

  const handleCloseWithFlush = useCallback(async () => {
    await flushPendingSave();
    onClose();
  }, [flushPendingSave, onClose]);

  // Close editor on Escape unless the delete confirmation dialog is open
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isConfirmDeleteOpen) {
        void handleCloseWithFlush();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isConfirmDeleteOpen, handleCloseWithFlush]);

  const refreshFormatState = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        list: document.queryCommandState('insertUnorderedList'),
      });
    } catch {
      // Ignore if selection is outside editable area
    }
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => {
      if (document.activeElement === editorRef.current) {
        refreshFormatState();
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [refreshFormatState]);

  const handleTitleChange = (nextTitle: string) => {
    setDraftTitle(nextTitle);
    scheduleSave({ title: nextTitle });
  };

  const handleContentInput = () => {
    if (!editorRef.current) return;
    const rawHtml = editorRef.current.innerHTML;
    const isEffectivelyEmpty =
      rawHtml === '<br>' || rawHtml === '<p><br></p>' || rawHtml.trim() === '';

    const cleanHtml = isEffectivelyEmpty ? '' : sanitizeNoteHtml(rawHtml);
    scheduleSave({ content: cleanHtml });
    refreshFormatState();
  };

  const applyFormat = (command: 'bold' | 'italic' | 'insertUnorderedList') => {
    editorRef.current?.focus();
    document.execCommand(command, false);
    handleContentInput();
  };

  const handleAddTagByName = async (rawTag: string) => {
    const trimmed = rawTag.trim().replace(/^#+/, '');
    if (!trimmed) return;

    const alreadyAssigned = note.tags.some(
      (existing) => existing.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (alreadyAssigned) {
      setTagInput('');
      return;
    }

    setIsTagBusy(true);
    setEditorError(null);
    try {
      const existingTag = availableTags.find(
        (tag) => tag.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existingTag) {
        await onAssignTag(note.id, { tagId: existingTag.id });
      } else {
        await onAssignTag(note.id, { name: trimmed });
      }
      setTagInput('');
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Failed to assign tag.');
    } finally {
      setIsTagBusy(false);
    }
  };

  const handleAssignExistingTag = async (tag: Tag) => {
    setIsTagBusy(true);
    setEditorError(null);
    try {
      await onAssignTag(note.id, { tagId: tag.id });
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Failed to assign tag.');
    } finally {
      setIsTagBusy(false);
    }
  };

  const handleRemoveTag = async (tagId: string) => {
    setIsTagBusy(true);
    setEditorError(null);
    try {
      await onRemoveTag(note.id, tagId);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Failed to remove tag.');
    } finally {
      setIsTagBusy(false);
    }
  };

  const suggestedTags = availableTags.filter(
    (tag) => !note.tags.some((assigned) => assigned.id === tag.id)
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Edit note"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#252430]/30 backdrop-blur-[1px]"
        onClick={() => void handleCloseWithFlush()}
        aria-hidden="true"
      />

      {/* Paper-style editor sheet */}
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#E6E0D4] bg-[#FFFDF9] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-4 border-b border-[#EFEBE2] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2 text-xs text-[#7D798D]">
            {saveStatus === 'saving' && (
              <>
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#5B48C7]"
                  aria-hidden="true"
                />
                <span>Saving...</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check className="h-3.5 w-3.5 text-[#5B48C7]" aria-hidden="true" />
                <span>Saved</span>
              </>
            )}
            {saveStatus === 'error' && (
              <>
                <AlertCircle className="h-3.5 w-3.5 text-[#B93838]" aria-hidden="true" />
                <span className="text-[#B93838]">Save failed</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatNoteDate(note.updatedAt)}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void onToggleFavorite(note.id)}
              aria-label={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              title={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
                note.isFavorite
                  ? 'bg-[#F2ECFD] text-[#6452D6]'
                  : 'text-[#777386] hover:bg-[#F3EFE7] hover:text-[#6452D6]'
              }`}
            >
              <Star
                className="h-4 w-4"
                fill={note.isFavorite ? 'currentColor' : 'none'}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => void onToggleArchive(note.id)}
              aria-label={note.isArchived ? 'Restore from archive' : 'Archive note'}
              title={note.isArchived ? 'Restore from archive' : 'Archive note'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
                note.isArchived
                  ? 'bg-[#E5EEF9] text-[#3B629D]'
                  : 'text-[#777386] hover:bg-[#EFF3FB] hover:text-[#3B629D]'
              }`}
            >
              {note.isArchived ? (
                <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Archive className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onRequestDelete(note)}
              aria-label="Delete note"
              title="Delete note"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#777386] transition-colors duration-150 hover:bg-[#FDF0F0] hover:text-[#B93838] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mx-1 h-5 w-px bg-[#EAE5DB]" aria-hidden="true" />

            <button
              type="button"
              onClick={() => void handleCloseWithFlush()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAE5FC] px-3.5 py-2 text-xs font-semibold text-[#4738A7] transition-colors duration-150 hover:bg-[#DFD7FA] focus-visible:outline-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
            >
              <span>Done</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Error notice */}
        {editorError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-[#F2CACA] bg-[#FDF2F2] px-5 py-2.5 text-xs text-[#9E2E2E] sm:px-6"
          >
            <span>{editorError}</span>
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => void flushPendingSave()}
                className="font-semibold underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {/* Formatting toolbar */}
        <div
          className="flex items-center gap-1 border-b border-[#EFEBE2] bg-[#FAF7F1] px-5 py-2 sm:px-6"
          role="toolbar"
          aria-label="Text formatting"
        >
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormat('bold')}
            aria-pressed={activeFormats.bold}
            aria-label="Bold"
            title="Bold (Ctrl+B)"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
              activeFormats.bold
                ? 'bg-[#EAE5FC] text-[#4C3BB5]'
                : 'text-[#5A576A] hover:bg-[#ECE7DD]'
            }`}
          >
            <Bold className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormat('italic')}
            aria-pressed={activeFormats.italic}
            aria-label="Italic"
            title="Italic (Ctrl+I)"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
              activeFormats.italic
                ? 'bg-[#EAE5FC] text-[#4C3BB5]'
                : 'text-[#5A576A] hover:bg-[#ECE7DD]'
            }`}
          >
            <Italic className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => applyFormat('insertUnorderedList')}
            aria-pressed={activeFormats.list}
            aria-label="Bullet list"
            title="Bullet list"
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
              activeFormats.list
                ? 'bg-[#EAE5FC] text-[#4C3BB5]'
                : 'text-[#5A576A] hover:bg-[#ECE7DD]'
            }`}
          >
            <List className="h-4 w-4" aria-hidden="true" />
          </button>

          {note.isArchived && (
            <span className="ml-auto text-xs font-medium text-[#3B629D]">
              Archived note
            </span>
          )}
        </div>

        {/* Scrollable writing surface */}
        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <input
            ref={titleInputRef}
            type="text"
            value={draftTitle}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Note title..."
            aria-label="Note title"
            className="w-full bg-transparent font-['Plus_Jakarta_Sans'] text-2xl font-bold tracking-tight text-[#1F1E28] placeholder:text-[#A4A0B0] focus:outline-none"
          />

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleContentInput}
            onKeyUp={refreshFormatState}
            onMouseUp={refreshFormatState}
            data-placeholder="Write your thoughts here..."
            aria-label="Note content"
            className="memo-editor mt-4 min-h-[240px] text-[15px]"
          />
        </div>

        {/* Tag management footer */}
        <div className="border-t border-[#EFEBE2] bg-[#FAF7F1] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {note.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                disabled={isTagBusy}
                onClick={() => void handleRemoveTag(tag.id)}
                aria-label={`Remove tag ${tag.name}`}
                className="inline-flex items-center gap-1 rounded-lg bg-[#EAE5FC] px-2.5 py-1 text-xs font-medium text-[#4738A7] transition-colors duration-150 hover:bg-[#DFD7FA] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
              >
                <span>#{tag.name}</span>
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAddTagByName(tagInput);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add tag..."
                aria-label="New tag name"
                disabled={isTagBusy}
                className="h-7 w-28 rounded-lg border border-[#E2DDD1] bg-white px-2.5 text-xs text-[#252430] placeholder:text-[#9A96A8] focus:border-[#6452D6] focus:outline-none disabled:opacity-60"
              />
              {tagInput.trim() && (
                <button
                  type="submit"
                  disabled={isTagBusy}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#6452D6] px-2.5 text-xs font-medium text-white hover:bg-[#5342C0] disabled:opacity-60 cursor-pointer"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add</span>
                </button>
              )}
            </form>
          </div>

          {suggestedTags.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-[#7D798D]">
              <span>Suggestions:</span>
              {suggestedTags.slice(0, 5).map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  disabled={isTagBusy}
                  onClick={() => void handleAssignExistingTag(tag)}
                  className="rounded-md px-2 py-0.5 text-xs font-medium text-[#5A576A] transition-colors duration-150 hover:bg-[#EAE5FC] hover:text-[#4738A7] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
                >
                  +{tag.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
