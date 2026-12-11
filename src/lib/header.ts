/** A mark on the progress strip in the header: a section of the page, drawn as on the route. */
export interface StripMark {
  /** The id of the section on the page. */
  id: string;
  label: string;
  /**
   * ring: a place passed; here: Seoul; open: not reached yet; square: no place; end: the last stop;
   * branch: a siding below the line, from the mark before it to the mark after it (Work).
   */
  kind: 'ring' | 'here' | 'open' | 'square' | 'end' | 'branch';
  /** For a branch: how many small squares stand on it, one per exhibit. */
  squares?: number;
}
