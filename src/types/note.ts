export interface Tag {
  id: string;
  userId: string;
  name: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  /** Stored as clean semantic HTML (paragraphs, bold, italic, bullet lists). */
  content: string;
  tags: Tag[];
  isFavorite: boolean;
  isArchived: boolean;
  updatedAt: string;
}

export type NavFilter = 'all' | 'favorites' | 'archive';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
