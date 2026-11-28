/** Direction B, Board: marks the section in view in the header board. */
const links = new Map<string, HTMLAnchorElement>();
document.querySelectorAll<HTMLAnchorElement>('[data-b-nav]').forEach((link) => {
  const id = link.dataset.bNav;
  if (id) links.set(id, link);
});

const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      links.forEach((link, id) => {
        if (id === entry.target.id) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }
  },
  { rootMargin: '-45% 0px -50% 0px' },
);

links.forEach((_, id) => {
  const section = document.getElementById(id);
  if (section) observer.observe(section);
});

// The opening has no entry in the board; it clears the mark.
const opening = document.getElementById('top');
if (opening) observer.observe(opening);
export {};
