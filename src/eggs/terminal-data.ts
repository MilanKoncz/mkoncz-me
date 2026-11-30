/** The shape of /terminal.json: a small file system built from profile.ts and the work collection. */

/** A file: lines of text. href: where `open` leads. */
export interface FileNode {
  kind: 'file';
  lines: string[];
  href?: string;
}

/** A folder. href: the page `cd` and `open` lead to. hidden: shown only by `ls -a`. */
export interface DirNode {
  kind: 'dir';
  children: Record<string, Node>;
  href?: string;
  hidden?: boolean;
}

export type Node = FileNode | DirNode;

export interface TerminalData {
  root: DirNode;
  languages: { name: string; native: string; lang: string; level: string }[];
}
