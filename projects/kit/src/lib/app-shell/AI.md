# AI notes: App shell

- One per app, in `app.html`; the router outlet goes inside it, the version label after it.
- Give every route a `title`: the top bar shows it. Do not set the bar's title by hand unless a page truly
  needs another one.
- Things go in by attribute (`lenziShellNav`, `lenziShellActions`, `lenziShellBanner`, `lenziShellBelow`); never
  put them in the page's own template to "look like" they are in the bar.
- A sign-in page: `data: { bare: true }` on its route.
- Scrolled past it, the bar closes onto its menu button by itself (`compact`): nothing to wire. A page's search bar
  stays in the page (`lenziShellSearch` was removed on 2026-11-25): never make it sticky, never move it into the bar.
- The navigation as a bar: `navigation="bar"` and a `LenziGlassTabBar` in `lenziShellTabs` (see its notes).
- Pages start under the bar: give a page `padding: 8px 16px 64px` and a `max-width` with `margin: 0 auto`;
  do not add a top margin for the bar.
- Never: a second toolbar, a permanent side navigation, a bottom navigation bar, a drawer that stays open on
  desktop. lenzi chose the drawer on every screen.
- A bar that stays at the bottom of every page (a player): `lenziShellDock` on it, once, in the shell. Never a
  `position: fixed` bar of the app's own: the shell keeps the pages, the "+" and the version clear of the dock.
