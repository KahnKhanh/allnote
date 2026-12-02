import { FormEvent, useState } from 'react';
import {
  Archive,
  Check,
  FileText,
  Hash,
  LogOut,
  NotebookPen,
  Pencil,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { NavFilter, Tag } from '../types/note';

interface SidebarProps {
  activeNav: NavFilter;
  selectedTagId: string | null;
  allTags: Tag[];
  counts: {
    all: number;
    favorites: number;
    archive: number;
  };
  tagCounts: Record<string, number>;
  isOpenMobile: boolean;
  isCreatingNote?: boolean;
  userEmail?: string | null;
  isLoggingOut?: boolean;
  onCloseMobile: () => void;
  onSelectNav: (nav: NavFilter) => void;
  onSelectTag: (tagId: string | null) => void;
  onCreateNote: () => void;
  onCreateTag: (name: string) => Promise<void>;
  onRenameTag: (tagId: string, name: string) => Promise<void>;
  onRequestDeleteTag: (tag: Tag) => void;
  onLogout: () => void;
}

export function Sidebar({
  activeNav,
  selectedTagId,
  allTags,
  counts,
  tagCounts,
  isOpenMobile,
  isCreatingNote = false,
  userEmail,
  isLoggingOut = false,
  onCloseMobile,
  onSelectNav,
  onSelectTag,
  onCreateNote,
  onCreateTag,
  onRenameTag,
  onRequestDeleteTag,
  onLogout,
}: SidebarProps) {
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [editingTagId, setEditingTagId] = useState<string | null>(null);
  const [editingTagName, setEditingTagName] = useState('');
  const [tagError, setTagError] = useState<string | null>(null);
  const [isSavingTag, setIsSavingTag] = useState(false);

  const navItems: Array<{
    id: NavFilter;
    label: string;
    count: number;
    icon: typeof FileText;
  }> = [
    { id: 'all', label: 'All Notes', count: counts.all, icon: FileText },
    { id: 'favorites', label: 'Favorites', count: counts.favorites, icon: Star },
    { id: 'archive', label: 'Archive', count: counts.archive, icon: Archive },
  ];

  const handleNavClick = (nav: NavFilter) => {
    onSelectNav(nav);
    onSelectTag(null);
    onCloseMobile();
  };

  const handleTagClick = (tagId: string) => {
    if (selectedTagId === tagId) {
      onSelectTag(null);
    } else {
      onSelectTag(tagId);
    }
    onCloseMobile();
  };

  const handleCreateTagSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setTagError(null);
    const trimmed = newTagName.trim().replace(/^#+/, '');

    if (!trimmed) {
      setTagError('Enter a tag name.');
      return;
    }

    const duplicate = allTags.some(
      (tag) => tag.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setTagError('This tag already exists.');
      return;
    }

    setIsSavingTag(true);
    try {
      await onCreateTag(trimmed);
      setNewTagName('');
      setIsAddingTag(false);
    } catch (err) {
      setTagError(err instanceof Error ? err.message : 'Failed to create tag.');
    } finally {
      setIsSavingTag(false);
    }
  };

  const handleRenameTagSubmit = async (tag: Tag) => {
    setTagError(null);
    const trimmed = editingTagName.trim().replace(/^#+/, '');

    if (!trimmed) {
      setTagError('Tag name cannot be empty.');
      return;
    }

    if (trimmed === tag.name) {
      setEditingTagId(null);
      return;
    }

    const duplicate = allTags.some(
      (existing) =>
        existing.id !== tag.id &&
        existing.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setTagError('Another tag already has that name.');
      return;
    }

    setIsSavingTag(true);
    try {
      await onRenameTag(tag.id, trimmed);
      setEditingTagId(null);
    } catch (err) {
      setTagError(err instanceof Error ? err.message : 'Failed to rename tag.');
    } finally {
      setIsSavingTag(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#F4F0E8] border-r border-[#E6E1D6] px-4 py-6">
      {/* Brand header */}
      <div className="flex items-center justify-between px-2 mb-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAE5FC] text-[#5B48C7]">
            <NotebookPen className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-['Plus_Jakarta_Sans'] text-xl font-bold tracking-tight text-[#1F1E28] whitespace-nowrap">
            Memo
          </span>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#5E5B6E] hover:bg-[#E9E4D8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6]"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary New Note CTA */}
      <button
        type="button"
        disabled={isCreatingNote}
        onClick={() => {
          onCreateNote();
          onCloseMobile();
        }}
        className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#6452D6] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#5342C0] active:bg-[#4939AD] disabled:cursor-not-allowed disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>{isCreatingNote ? 'Creating...' : 'New Note'}</span>
      </button>

      {/* Primary navigation */}
      <nav aria-label="Notes navigation" className="space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id && selectedTagId === null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] cursor-pointer ${
                isActive
                  ? 'bg-[#EAE5FC] font-semibold text-[#3C2E96]'
                  : 'font-medium text-[#4D4B5B] hover:bg-[#EAE5DA] hover:text-[#252430]'
              }`}
            >
              <span className="flex items-center gap-2.5 whitespace-nowrap">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-[#5B48C7]' : 'text-[#777487]'
                  }`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </span>
              <span
                className={`text-xs tabular-nums ${
                  isActive ? 'text-[#5B48C7]' : 'text-[#838092]'
                }`}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Tags section */}
      <div className="mt-8 flex-1 overflow-y-auto">
        <div className="mb-2 flex items-center justify-between px-3">
          <h2 className="text-xs font-semibold text-[#7A7789]">Tags</h2>
          <div className="flex items-center gap-2">
            {selectedTagId && (
              <button
                type="button"
                onClick={() => onSelectTag(null)}
                className="text-xs font-medium text-[#5B48C7] hover:underline focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTagError(null);
                setEditingTagId(null);
                setIsAddingTag((prev) => !prev);
              }}
              aria-label={isAddingTag ? 'Cancel new tag' : 'Create new tag'}
              title={isAddingTag ? 'Cancel' : 'New tag'}
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#6C687B] transition-colors duration-150 hover:bg-[#E7E2D6] hover:text-[#252430] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
            >
              {isAddingTag ? (
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {isAddingTag && (
          <form onSubmit={handleCreateTagSubmit} className="mb-2 px-1">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Tag name..."
                aria-label="New tag name"
                autoFocus
                disabled={isSavingTag}
                className="h-8 min-w-0 flex-1 rounded-lg border border-[#DDD7CA] bg-white px-2.5 text-xs text-[#252430] placeholder:text-[#9A96A8] focus:border-[#6452D6] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSavingTag}
                className="h-8 rounded-lg bg-[#6452D6] px-2.5 text-xs font-semibold text-white hover:bg-[#5342C0] disabled:opacity-60 cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>
        )}

        {tagError && (
          <p className="mb-2 px-3 text-xs text-[#A83232]" role="alert">
            {tagError}
          </p>
        )}

        {allTags.length === 0 && !isAddingTag ? (
          <p className="px-3 py-1.5 text-xs text-[#8A8699]">
            No tags yet. Click + to create one.
          </p>
        ) : (
          <div className="space-y-1">
            {allTags.map((tag) => {
              const isSelected = selectedTagId === tag.id;
              const isEditing = editingTagId === tag.id;
              const count = tagCounts[tag.id] ?? 0;

              if (isEditing) {
                return (
                  <form
                    key={tag.id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRenameTagSubmit(tag);
                    }}
                    className="flex items-center gap-1 px-1 py-0.5"
                  >
                    <input
                      type="text"
                      value={editingTagName}
                      onChange={(e) => setEditingTagName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEditingTagId(null);
                          setTagError(null);
                        }
                      }}
                      aria-label={`Rename tag ${tag.name}`}
                      autoFocus
                      disabled={isSavingTag}
                      className="h-8 min-w-0 flex-1 rounded-lg border border-[#7B6BE0] bg-white px-2.5 text-xs text-[#252430] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={isSavingTag}
                      aria-label="Save tag name"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EAE5FC] text-[#4738A7] hover:bg-[#DDD5FA] cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTagId(null);
                        setTagError(null);
                      }}
                      aria-label="Cancel rename"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7D798D] hover:bg-[#E7E2D6] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </form>
                );
              }

              return (
                <div
                  key={tag.id}
                  className={`group flex items-center justify-between rounded-xl transition-colors duration-150 ${
                    isSelected
                      ? 'bg-[#E5EEF9] text-[#2A4C7D]'
                      : 'text-[#525060] hover:bg-[#EAE5DA] hover:text-[#252430]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleTagClick(tag.id)}
                    className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] cursor-pointer ${
                      isSelected ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <Hash
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? 'text-[#4B74B4]' : 'text-[#8B8899]'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{tag.name}</span>
                  </button>

                  <div className="flex items-center gap-0.5 pr-2 shrink-0">
                    <div className="flex items-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
                      <button
                        type="button"
                        onClick={() => {
                          setTagError(null);
                          setIsAddingTag(false);
                          setEditingTagId(tag.id);
                          setEditingTagName(tag.name);
                        }}
                        aria-label={`Rename tag ${tag.name}`}
                        title="Rename tag"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[#7B778A] hover:bg-[#DDD7CA]/70 hover:text-[#252430] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
                      >
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteTag(tag)}
                        aria-label={`Delete tag ${tag.name}`}
                        title="Delete tag"
                        className="flex h-6 w-6 items-center justify-center rounded-md text-[#7B778A] hover:bg-[#FDF0F0] hover:text-[#B93838] focus-visible:outline-2 focus-visible:outline-[#6452D6] cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    <span
                      className={`min-w-[1.25rem] text-right text-xs tabular-nums ${
                        isSelected ? 'text-[#4B74B4]' : 'text-[#8C899A]'
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Account & Logout */}
      <div className="mt-4 border-t border-[#E6E1D6] pt-4">
        {userEmail && (
          <p
            title={userEmail}
            className="mb-2 truncate px-3 text-xs font-medium text-[#706C80]"
          >
            {userEmail}
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            onCloseMobile();
            onLogout();
          }}
          disabled={isLoggingOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#4D4B5B] transition-colors duration-150 hover:bg-[#EAE5DA] hover:text-[#252430] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6452D6] whitespace-nowrap cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0 text-[#777487]" aria-hidden="true" />
          <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed-width sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#252430]/25 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
