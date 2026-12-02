import { Archive, ArchiveRestore, Star, Trash2 } from 'lucide-react';
import { Note } from '../types/note';
import { formatNoteDate, stripHtml } from '../utils/noteHelpers';

interface NoteCardProps {
  note: Note;
  onOpen: (note: Note) => void;
  onToggleFavorite: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onRequestDelete: (note: Note) => void;
}

export function NoteCard({
  note,
  onOpen,
  onToggleFavorite,
  onToggleArchive,
  onRequestDelete,
}: NoteCardProps) {
  const previewText = stripHtml(note.content);
  const formattedDate = formatNoteDate(note.updatedAt);

  return (
    <article
      onClick={() => onOpen(note)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(note);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Open note: ${note.title || 'Untitled Note'}`}
      className="group flex flex-col justify-between rounded-2xl border border-[#E7E2D8] bg-[#FFFDF9] p-5 text-left transition-all duration-150 hover:border-[#C9BFF0] hover:shadow-[0_8px_24px_-12px_rgba(91,72,199,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] cursor-pointer"
    >
      <div>
        {/* Card header: Note title + favorite toggle */}
        <div className="flex items-start justify-between gap-3">
          <h3
            className={`font-['Plus_Jakarta_Sans'] text-base font-semibold leading-snug line-clamp-2 ${
              note.title.trim() ? 'text-[#22212C]' : 'italic text-[#9793A6]'
            }`}
          >
            {note.title.trim() || 'Untitled Note'}
          </h3>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(note.id);
            }}
            aria-label={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            title={note.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer ${
              note.isFavorite
                ? 'bg-[#F4EEFD] text-[#6452D6]'
                : 'text-[#9A96A8] hover:bg-[#F3EFE7] hover:text-[#6452D6]'
            }`}
          >
            <Star
              className="h-4 w-4"
              fill={note.isFavorite ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Short content preview */}
        <p className="mt-2.5 text-sm leading-relaxed text-[#5C596B] line-clamp-3">
          {previewText || 'No additional text yet. Click to start writing.'}
        </p>
      </div>

      {/* Footer: Tags, date, and quick actions */}
      <div className="mt-5 pt-3.5 border-t border-[#EFEBE2] flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {note.tags.length > 0 && (
            <div className="mb-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-medium text-[#5B48C7]">
              {note.tags.map((tag) => (
                <span key={tag.id} className="truncate">
                  #{tag.name}
                </span>
              ))}
            </div>
          )}
          <time
            dateTime={note.updatedAt}
            className="block text-xs text-[#888496] tabular-nums"
          >
            {formattedDate}
          </time>
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleArchive(note.id);
            }}
            aria-label={note.isArchived ? 'Restore note' : 'Archive note'}
            title={note.isArchived ? 'Restore note' : 'Archive note'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D798D] hover:bg-[#EFF3FB] hover:text-[#3E64A3] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
          >
            {note.isArchived ? (
              <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Archive className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRequestDelete(note);
            }}
            aria-label="Delete note"
            title="Delete note"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7D798D] hover:bg-[#FDF0F0] hover:text-[#B93838] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
