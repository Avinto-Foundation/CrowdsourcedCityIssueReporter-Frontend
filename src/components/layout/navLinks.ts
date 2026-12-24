/** Main navigation links, shared by the header, mobile menu and footer. */
export const NAV_LINKS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/issues', key: 'nav.browse', end: false },
  { to: '/map', key: 'nav.map', end: false },
  { to: '/#how-it-works', key: 'nav.about', end: false },
] as const
