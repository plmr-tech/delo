export type Status = 'todo' | 'doing' | 'done';

export type Priority = 1 | 2 | 3;

interface BaseItem {
  id: number;
  text: string;
  boards: string[];
  tags: string[];
  starred: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Task extends BaseItem {
  kind: 'task';
  status: Status;
  priority: Priority;
  due?: string;
  doneAt?: string;
}

export interface Note extends BaseItem {
  kind: 'note';
}

export type Item = Task | Note;

export interface Data {
  version: 1;
  nextId: number;
  items: Item[];
  archive: Item[];
}
