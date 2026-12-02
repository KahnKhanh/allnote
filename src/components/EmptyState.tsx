import { Archive, FileText, Plus, Search, Star } from 'lucide-react';
import { NavFilter, Tag } from '../types/note';

interface EmptyStateProps {
  activeNav: NavFilter;
  selectedTag: Tag | null;
  searchQuery: string;
  onClearFilters: () => void;
  onCreateNote: () => void;
}

export function EmptyState({
  activeNav,
  selectedTag,
  searchQuery,
  onClearFilters,
  onCreateNote,
}: EmptyStateProps) {
  const hasSearch = searchQuery.trim().length > 0;

  let Icon = FileText;
  let title = 'No notes yet';
  let description = 'Capture a quick thought, checklist, or idea to get started.';
  let showCreateButton = true;
  let showClearButton = false;

  if (hasSearch) {
    Icon = Search;
    title = 'No matching notes';
    description = `Nothing matched "${searchQuery.trim()}". Try another keyword or clear your search.`;
    showCreateButton = false;
    showClearButton = true;
  } else if (selectedTag) {
    Icon = FileText;
    title = `No notes tagged #${selectedTag.name}`;
    description = 'Create a new note or add this tag to an existing note.';
    showCreateButton = true;
    showClearButton = true;
  } else if (activeNav === 'favorites') {
    Icon = Star;
    title = 'No favorite notes';
    description = 'Click the star icon on any note to keep your most important notes handy.';
    showCreateButton = false;
  } else if (activeNav === 'archive') {
    Icon = Archive;
    title = 'Archive is empty';
    description = 'Notes you archive will stay tucked away here until you restore or delete them.';
    showCreateButton = false;
  }

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7E2D8] bg-[#FFFDF9] px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAE5FC] text-[#5B48C7]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>

      <h3 className="font-['Plus_Jakarta_Sans'] text-lg font-semibold text-[#22212C]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#676477]">
        {description}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {showClearButton && (
          <button
            type="button"
            onClick={onClearFilters}
            className="rounded-xl border border-[#DDD7CA] bg-white px-4 py-2 text-sm font-medium text-[#3F3D4C] transition-colors duration-150 hover:bg-[#F5F1E9] focus-visible:outline-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
          >
            Clear filter
          </button>
        )}

        {showCreateButton && (
          <button
            type="button"
            onClick={onCreateNote}
            className="inline-flex items-center gap-2 rounded-xl bg-[#6452D6] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#5342C0] focus-visible:outline-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Note</span>
          </button>
        )}
      </div>
    </div>
  );
}
