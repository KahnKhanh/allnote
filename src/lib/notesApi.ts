import { supabase } from './supabase';
import { Note, Tag } from '../types/note';

interface NoteRow {
  id: string;
  user_id: string;
  title: string | null;
  content: string | null;
  is_favorite: boolean | null;
  is_archived: boolean | null;
  updated_at: string;
}

interface TagRow {
  id: string;
  user_id: string;
  name: string;
}

interface NoteTagRow {
  note_id: string;
  tag_id: string;
  user_id?: string;
}

function getClient() {
  if (!supabase) {
    throw new Error(
      'Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.'
    );
  }
  return supabase;
}

async function getAuthenticatedUserId(): Promise<string> {
  const client = getClient();
  const {
    data: { session },
    error,
  } = await client.auth.getSession();

  if (error || !session?.user?.id) {
    throw new Error('You must be logged in to perform this action.');
  }

  return session.user.id;
}

function mapTagRow(row: TagRow): Tag {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
  };
}

function mapNoteRow(row: NoteRow, tags: Tag[]): Note {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title ?? '',
    content: row.content ?? '',
    tags,
    isFavorite: Boolean(row.is_favorite),
    isArchived: Boolean(row.is_archived),
    updatedAt: row.updated_at,
  };
}

/**
 * Fetches all notes, tags, and note_tags for the authenticated user.
 */
export async function fetchUserWorkspace(userId: string): Promise<{
  notes: Note[];
  tags: Tag[];
}> {
  const client = getClient();

  const [notesResult, tagsResult] = await Promise.all([
    client
      .from('notes')
      .select('id, user_id, title, content, is_favorite, is_archived, updated_at')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false }),
    client
      .from('tags')
      .select('id, user_id, name')
      .eq('user_id', userId)
      .order('name', { ascending: true }),
  ]);

  if (notesResult.error) {
    throw new Error(notesResult.error.message);
  }
  if (tagsResult.error) {
    throw new Error(tagsResult.error.message);
  }

  const noteRows = (notesResult.data ?? []) as NoteRow[];
  const tags = ((tagsResult.data ?? []) as TagRow[]).map(mapTagRow);
  const tagMap = new Map(tags.map((tag) => [tag.id, tag]));

  let linkRows: NoteTagRow[] = [];
  if (noteRows.length > 0) {
    const noteIds = noteRows.map((note) => note.id);
    const { data: linksData, error: linksError } = await client
      .from('note_tags')
      .select('note_id, tag_id')
      .eq('user_id', userId)
      .in('note_id', noteIds);

    if (linksError) {
      throw new Error(linksError.message);
    }
    linkRows = (linksData ?? []) as NoteTagRow[];
  }

  const tagsByNoteId = new Map<string, Tag[]>();
  for (const link of linkRows) {
    const tag = tagMap.get(link.tag_id);
    if (!tag) continue;
    const existing = tagsByNoteId.get(link.note_id) ?? [];
    existing.push(tag);
    tagsByNoteId.set(link.note_id, existing);
  }

  const notes = noteRows.map((row) =>
    mapNoteRow(row, tagsByNoteId.get(row.id) ?? [])
  );

  return { notes, tags };
}

/**
 * Creates a new note in public.notes for the authenticated user,
 * optionally linking an initial tag in public.note_tags.
 */
export async function createNoteInDb(
  userId: string,
  options?: { isFavorite?: boolean; initialTag?: Tag | null }
): Promise<Note> {
  const client = getClient();
  const now = new Date().toISOString();

  const { data, error } = await client
    .from('notes')
    .insert({
      user_id: userId,
      title: '',
      content: '',
      is_favorite: Boolean(options?.isFavorite),
      is_archived: false,
      updated_at: now,
    })
    .select('id, user_id, title, content, is_favorite, is_archived, updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to create note.');
  }

  const createdRow = data as NoteRow;
  const attachedTags: Tag[] = [];

  if (options?.initialTag) {
    if (options.initialTag.userId !== userId) {
      throw new Error('Cannot assign a tag that does not belong to your account.');
    }

    const { error: linkError } = await client.from('note_tags').insert({
      note_id: createdRow.id,
      tag_id: options.initialTag.id,
      user_id: userId,
    });

    if (linkError) {
      throw new Error(linkError.message);
    }
    attachedTags.push(options.initialTag);
  }

  return mapNoteRow(createdRow, attachedTags);
}

/**
 * Updates one or more fields on an existing note owned by userId.
 */
export async function updateNoteInDb(
  userId: string,
  noteId: string,
  updates: {
    title?: string;
    content?: string;
    is_favorite?: boolean;
    is_archived?: boolean;
  }
): Promise<string> {
  const client = getClient();
  const now = new Date().toISOString();

  const { data, error } = await client
    .from('notes')
    .update({
      ...updates,
      updated_at: now,
    })
    .eq('id', noteId)
    .eq('user_id', userId)
    .select('updated_at')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to update note.');
  }

  return (data as { updated_at: string }).updated_at;
}

/**
 * Permanently deletes a note and its tag assignments.
 */
export async function deleteNoteInDb(userId: string, noteId: string): Promise<void> {
  const client = getClient();

  const { error: linksError } = await client
    .from('note_tags')
    .delete()
    .eq('note_id', noteId)
    .eq('user_id', userId);

  if (linksError) {
    throw new Error(linksError.message);
  }

  const { error } = await client
    .from('notes')
    .delete()
    .eq('id', noteId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Creates a new tag in public.tags for the authenticated user.
 */
export async function createTagInDb(userId: string, name: string): Promise<Tag> {
  const client = getClient();
  const trimmedName = name.trim();

  const { data, error } = await client
    .from('tags')
    .insert({
      user_id: userId,
      name: trimmedName,
    })
    .select('id, user_id, name')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to create tag.');
  }

  return mapTagRow(data as TagRow);
}

/**
 * Renames an existing tag owned by the authenticated user.
 */
export async function renameTagInDb(
  userId: string,
  tagId: string,
  name: string
): Promise<Tag> {
  const client = getClient();
  const trimmedName = name.trim();

  const { data, error } = await client
    .from('tags')
    .update({ name: trimmedName })
    .eq('id', tagId)
    .eq('user_id', userId)
    .select('id, user_id, name')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to rename tag.');
  }

  return mapTagRow(data as TagRow);
}

/**
 * Deletes a tag and all of its note_tags assignments.
 */
export async function deleteTagInDb(userId: string, tagId: string): Promise<void> {
  const client = getClient();

  const { error: linksError } = await client
    .from('note_tags')
    .delete()
    .eq('tag_id', tagId)
    .eq('user_id', userId);

  if (linksError) {
    throw new Error(linksError.message);
  }

  const { error } = await client
    .from('tags')
    .delete()
    .eq('id', tagId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }
}

/**
 * Assigns an existing tag to a note via public.note_tags.
 * Verifies the authenticated session, note/tag ownership, and prevents duplicates.
 */
export async function assignTagToNoteInDb(
  noteId: string,
  tagId: string
): Promise<{ alreadyAssigned: boolean }> {
  const client = getClient();
  const userId = await getAuthenticatedUserId();

  // Verify both the note and tag belong to the currently authenticated user
  const [noteCheck, tagCheck, existingLink] = await Promise.all([
    client
      .from('notes')
      .select('id')
      .eq('id', noteId)
      .eq('user_id', userId)
      .maybeSingle(),
    client
      .from('tags')
      .select('id')
      .eq('id', tagId)
      .eq('user_id', userId)
      .maybeSingle(),
    client
      .from('note_tags')
      .select('note_id')
      .eq('note_id', noteId)
      .eq('tag_id', tagId)
      .eq('user_id', userId)
      .maybeSingle(),
  ]);

  if (noteCheck.error) {
    throw new Error(`Could not verify note ownership: ${noteCheck.error.message}`);
  }
  if (!noteCheck.data) {
    throw new Error('Note not found or does not belong to your account.');
  }

  if (tagCheck.error) {
    throw new Error(`Could not verify tag ownership: ${tagCheck.error.message}`);
  }
  if (!tagCheck.data) {
    throw new Error('Tag not found or does not belong to your account.');
  }

  if (existingLink.error) {
    throw new Error(
      `Could not check existing tag assignment: ${existingLink.error.message}`
    );
  }
  if (existingLink.data) {
    return { alreadyAssigned: true };
  }

  const { error } = await client.from('note_tags').insert({
    note_id: noteId,
    tag_id: tagId,
    user_id: userId,
  });

  if (error) {
    throw new Error(`Failed to assign tag to note: ${error.message}`);
  }

  return { alreadyAssigned: false };
}

/**
 * Removes a tag assignment from a note in public.note_tags for the current user.
 */
export async function removeTagFromNoteInDb(
  noteId: string,
  tagId: string
): Promise<void> {
  const client = getClient();
  const userId = await getAuthenticatedUserId();

  const { error } = await client
    .from('note_tags')
    .delete()
    .eq('note_id', noteId)
    .eq('tag_id', tagId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Failed to remove tag from note: ${error.message}`);
  }
}
