/** A mark on the progress strip in the header: a section of the page, drawn as on the route. */
export interface StripMark {
  /** The id of the section on the page. */
  id: string;
  label: string;
  /**
   * ring: a place passed; here: Seoul; open: not reached yet; square: no place; end: the last stop;
   * section: a chapter apart from the line (Work, Contact), with a short line of its own.
   */
  kind: 'ring' | 'here' | 'open' | 'square' | 'end' | 'section';
}
