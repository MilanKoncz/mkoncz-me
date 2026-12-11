/** A mark on the progress strip in the header: a section of the page, drawn as on the route. */
export interface StripMark {
  /** The id of the section on the page. */
  id: string;
  label: string;
  /**
   * ring: a place passed; here: Seoul; open: not reached yet; contact: a short line after the route.
   */
  kind: 'ring' | 'here' | 'open' | 'contact';
}
