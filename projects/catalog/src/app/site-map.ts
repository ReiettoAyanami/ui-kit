// The pages of the catalog: the one place that says which exist (lenzi, 2026-11-13: "Don't list them
// manually, use a code solution to know which pages are there / can be generated"). The routes are
// built from it (app.routes.ts: a page here without its component does not compile), the Admin page
// lists it, and the build writes it down for the server (tools/pages.mjs → dist/site-pages.json), which
// gives the public only what the public pages read. A new entry here, or a new piece in the registry,
// is everywhere by itself. A plain data module (no schematic makes one), with no imports: Node reads
// it as it is.

/** A page with a fixed address. */
export interface SiteEntry {
  /** Its address without the first "/". */
  path: string;
  title: string;
  /**
   * Always public, without a toggle: the catalog itself (lenzi, 2026-11-13: "Il catalogo deve sempre
   * rimanere pubblico, sono le altre pagine che dovrebbero rimanere nascoste con i contenuti"), and
   * the Admin page, where the admin signs in.
   */
  always?: boolean;
  /** A document of the kit the page shows (relative to projects/kit). */
  file?: string;
  /** What else it reads from the server: refused to the public while the page is hidden. */
  resources?: readonly string[];
  /**
   * A mockup, what it tries, listed on the Mockups page. Public, as the pages the admin may hide (lenzi, 2026-12-10:
   * "prima mettile pubbliche poi quando te lo dico, te lo metti privato"); private when lenzi says so (`private`).
   */
  mockup?: string;
  /** A mockup lenzi made private: the admin's only, never the public's, without a toggle on the Admin page. */
  private?: boolean;
  /** The admin's only, never the public's (without a toggle on the Admin page). */
  admin?: boolean;
}

export const SITE = [
  // the overview's tile of changes reads the history only while /history is shown (that page's data, served with it)
  { path: '', title: 'ui-kit', always: true },
  { path: 'components', title: 'Components', always: true },
  // the Scenes tab (2026-11-14): everyone makes scenes in the maker ("gli utenti devono finire lí!") and shares
  // them by a link, which shows the scene alone (a tab, an iframe)
  { path: 'scenes', title: 'Scenes', always: true },
  { path: 'scenes/maker', title: 'Scene maker', always: true },
  { path: 'scene', title: 'Scene', always: true },
  { path: 'rules', title: 'Rules', file: 'RULES.md' },
  { path: 'ai-rules', title: 'AI rules', file: 'AI-RULES.md' },
  { path: 'variables', title: 'Variables', resources: ['kit-src/src/styles/tokens.json'] },
  // the highlights of Liquid Glass, their variables tuned over glass (lenzi, 2026-12-01: "fammi una pagina che facciamo
  // il fine tuning di questi highlight")
  { path: 'highlights', title: 'Highlights', resources: ['kit-src/src/styles/tokens.json'] },
  // a mockup of the tab bar's lens after the App Store's (lenzi, 2026-12-05: "Look at it better please, make a mockup in
  // a dedicated page")
  { path: 'tab-lens', title: 'Tab lens', mockup: "The tab bar's lens after the App Store's." },
  // the showcase's list with the tab bar's lens, a mockup (lenzi, 2026-12-06: "Fammi un mockup in una pagina separata")
  { path: 'list-lens', title: 'List lens', mockup: "The showcase's list with the tab bar's lens." },
  // the list's entries laid out and spaced in several ways (lenzi, 2026-12-06: "fammi una pagina con diverse impaginazioni")
  { path: 'list-layouts', title: 'List layouts', mockup: "The list's entries laid out and spaced in several ways." },
  // when a card's title too long slides on its one line (lenzi, 2026-12-15, Spowk's cards: "metti testo scorrevole su una
  // sola linea con fade ambo i lati se il titolo é troppo lungo"), the kit's LenziMarquee
  { path: 'marquee', title: 'Title marquee', mockup: "A card's title too long on one line, sliding and faded at its sides: always, while pointed at, or while it plays." },
  // the home with grainy gradients, a mockup (lenzi, 2026-12-07: "Fammi un mockup per introdurre dei grainy gradients nella
  // home")
  // the background under the hero turned to frosted glass through a grainy gradient (lenzi, 2026-12-11: "fammi dei
  // mockup per uno sfondo-blur che appare come un gradient ... l-intento é farlo sembrare frosted glass")
  { path: 'home-frost', title: 'Home frost', mockup: 'The home frosted under its hero, the frost coming in through a grainy gradient: CSS’s, ours dynamic, ours static.' },
  { path: 'home-grainy', title: 'Home grainy', mockup: 'The home with grainy gradients: smoke, ink, grainy blobs, Orb.' },
  // the catchphrase under the name in other faces, a mockup (lenzi, 2026-12-10: "fammi diversi mockup con diversi font")
  { path: 'lowk-fonts', title: 'Lowk fonts', mockup: 'The catchphrase under the name in other faces.' },
  // the player bar laid out and spaced in several ways, each measured live (lenzi, 2026-12-10: "lo spacing di sta barra é
  // strano, fammi una pagina di mockups per l'impaginazione, controlla bene padding e margini")
  { path: 'player-layouts', title: 'Player layouts', mockup: "Spowk's player bar laid out and spaced in several ways, measured." },
  // the bar again, of Liquid Glass only (lenzi, 2026-12-11: "Fammi solo proposte liquid glass ... Fammi altri mockup
  // rispettando questa richiesta o migliorandola")
  // menus opening as iOS opens an app (lenzi, 2026-12-11: "Mi fai un mockup di quell'animazione per il menu?"), and
  // the volume's icon muting ("vorrei che lo slash partisse dal basso verso l'alto")
  { path: 'menu-open', title: 'Menu open', mockup: "Menus that open out of their button as iOS opens an app; the volume's slash drawn from the foot up." },
  // the bar's spacing up and down, and the lyrics' window (lenzi, 2026-12-11: "abbiamo sempre problemi di spacing in
  // verticale ora, fammi dei nuovi mockup"; "un effetto hover che apre una finestrella con la linea corrente di testo")
  { path: 'player-spacing', title: 'Player spacing', mockup: "Spowk's bar spaced up and down three ways, its lines measured; the lyrics' window on hover." },
  // H perfected, a page of its own (lenzi, 2026-12-11: "the h let's make me a page")
  { path: 'player-h', title: 'Player H', mockup: "Spowk's bar H perfected: H as chosen and H refined, each measured." },
  // the bar as wide as the page's content (lenzi, 2026-12-20: "la prima pagina é ancora tutta impiccata nel centro")
  { path: 'player-wide', title: 'Player wide', mockup: "Spowk's bar as wide as the page's content, its room on a wide screen: the wave growing, the wave under the controls, or all of it held in the middle." },
  // Spowk's home, a section at a time (lenzi, 2026-12-11: "let's make some mockups for the homepage ... we gotta do
  // something to replace not existing images and rework the individual tabs a bit"; "lo dividerei a sezioni: Una
  // sezione sopra con i Recently played"; laid out as a table, never staggered)
  { path: 'spowk-recent', title: 'Spowk recently played', mockup: "Spowk's home, its Recently played: the most played with two lists beside, a table, resume cards." },
  // The comparison under C has its own choice, independent of the layout at the top of Recently played.
  { path: 'spowk-resume', title: 'Spowk resume cards', mockup: 'Resume cards for the library on playlists without a cover: initials, miniature scenes, or the card of the rest of the home.' },
  { path: 'spowk-covers', title: 'Spowk covers', mockup: "What stands for a missing cover on Spowk's home: a monogram, four of its own, a type cover." },
  { path: 'spowk-cards', title: 'Spowk cards', mockup: "Spowk's home's card: caption, tinted, frosted." },
  // the whole home from the choices (lenzi, 2026-12-14): Type cover, Recently played A with the hero glass in its
  // cover's colour and the lists solid, the card lenzi drew (the title crossed by a blurred line to the edge, Play, a
  // small wave while it plays: "quando quella card sta suonando, mostra sulla card una piccola barra dinamica"), the bar H
  { path: 'spowk-home', title: 'Spowk home', mockup: "Spowk's whole home from the choices: the card's frost fading in as the home's, what lies on its edge, cyan over a scene of its own." },
  // Spowk's home as a mosaic (lenzi, 2026-12-15: "Home a mosaico, 'un po' de fuori'", "La parte bassa della Home un po'
  // più interessante"): an editorial pattern, the big one is what plays, covers thrown on the table
  { path: 'spowk-mosaic', title: 'Spowk mosaic', mockup: "Spowk's home as a mosaic: an editorial pattern, the big one is what plays, or covers thrown on the table." },
  { path: 'spowk-low', title: 'Spowk low cards', mockup: "Spowk's low cards show their cover: the words beside it, over it, on one line, or no low cells at all." },
  { path: 'spowk-app', title: 'Spowk home', mockup: "Spowk's home alone, every choice applied; the title font, the low cards and the fade still to pick." },
  // how far the album's colours go once its Play starts, picked on /spowk-app (lenzi, 2026-12-15: "una volta che usiamo
  // il play tutto si colora da li partendo dal play"); its own key, so its choice is apart from the home's
  { path: 'spowk-colour', title: 'Spowk album colour', mockup: "Spowk's home coloured from the Play pressed: the accents only, or the accents and the background." },
  { path: 'spowk-crop', title: 'Spowk covers in cells', mockup: "How Spowk's covers fill a wide or tall cell: cut round the middle, round their detail, or whole over a blur of themselves." },
  { path: 'spowk-strip', title: 'Spowk strip edge', mockup: "Spowk's strip of Playlists and albums, mosaic A as chosen: its pages wider than the column (cut at its edge), or A's same pattern as wide as the column." },
  { path: 'spowk-fade', title: 'Spowk card fade', mockup: "Spowk's cards' frost from the bottom, softer: as now, on an ease curve, or as the kit home's hero; small squares round from Play." },
  // the cards' frost lighter to draw (lenzi, 2026-12-19: "lagga tutto"; six blurs, six layers, at every frame of a scroll)
  { path: 'spowk-frost-cost', title: 'Spowk frost cost', mockup: "Spowk's cards' frost lighter to draw, as close to now as it can: three blurs instead of six, one on its whole mask, or six only on the card that plays; B, one blur, chosen: every Spowk page's." },
  // the small cells' title on a phone (2026-12-17: beside Play it had 30 to 90 px at 390 px)
  { path: 'spowk-arrows', title: 'Spowk arrows', mockup: "Spowk's strip arrows, sometimes over a cut card by its Play: beside the section's title, on the row's edges, or only when pointed at." },
  { path: 'spowk-small-title', title: 'Spowk small titles', mockup: "Spowk's small cells on a phone, their title beside Play cramped: Play in the corner, the title on its own line, or its own line only where it is cramped." },
  // the album's colours spreading from the Play as an oil stain (lenzi, 2026-12-19: "fate in modo che l'animazione parta
  // macchia d'olio a partire dal play della card")
  { path: 'spowk-reveal', title: 'Spowk colour from Play', mockup: "Spowk's album colours spreading from the Play pressed: an oil stain, a stain throwing drops, a slow seep, or the circle of now." },
  // Playlists and albums on a computer (lenzi, 2026-12-19: "non é che se l'interfaccia deve girare anche su mobile poi su
  // web dev'essere una striscia orizzontale")
  { path: 'spowk-desktop', title: 'Spowk on a computer', mockup: "Spowk's Playlists and albums on a wide window: mosaic A going down, a grid beside the hero, or rows that fill; the strip on a phone." },
  { path: 'spowk-fonts', title: 'Spowk title font', mockup: "Spowk's cards' title font, on the strip of Playlists and albums: a warm serif, a technical grotesk, a heavy plain one." },
  { path: 'player-glass', title: 'Player glass', mockup: "Spowk's player bar of Liquid Glass: squarer, the volume in a popup, the knob's light." },
  // the Play in the album's colour (lenzi, 2026-12-15: "fai adattare il pulsante play ecc all'album. Hai presente la
  // cosa del pixel di generare delle palette automaticamente con l'immagine dello sfondo?")
  { path: 'album-palette', title: 'Album palette', mockup: "Spowk's Play in the album's colour, Material You's way: each cover's palette measured; the Play filled, ringed, or the whole bar tinted." },
  // the mockups above, listed, from a button in the drawer: public, as they are (lenzi, 2026-12-10: "Fai magari una
  // sezione mockups")
  { path: 'mockups', title: 'Mockups' },
  { path: 'libraries', title: 'Libraries', resources: ['kit-src/libraries.json'] },
  { path: 'history', title: 'History', resources: ['api/history'] },
  { path: 'admin', title: 'Admin', always: true },
] as const satisfies readonly SiteEntry[];

/** The address of a fixed page: the routes need a component for each. */
export type SitePath = (typeof SITE)[number]['path'];

/** One page of the catalog, as the Admin page and the server know it. */
export interface SitePage {
  /** Its address without the first "/": "", "rules", "components/add-button". */
  key: string;
  title: string;
  /** Always public, without a toggle. */
  always: boolean;
  /** What it reads from the server ("kit-src/RULES.md", "api/history"). */
  resources: string[];
  /** The admin's only: never shown to the public, and no toggle for it. */
  admin: boolean;
}

/** What a page of a piece needs from the registry. */
interface Piece {
  id: string;
  name: string;
  files: readonly string[];
  readme: string;
  ai: string;
}

/** The address of a piece's page; its demo's frame belongs to it. */
export const componentKey = (id: string): string => `components/${id}`;

/** Every page there is: the fixed ones, and one per piece of the registry (always public: they are the catalog). */
export function sitePages(pieces: readonly Piece[], entries: readonly SiteEntry[] = SITE): SitePage[] {
  const fixed = entries.map((entry) => ({
    key: entry.path,
    title: entry.title,
    always: entry.always === true,
    resources: [...(entry.file ? [`kit-src/${entry.file}`] : []), ...(entry.resources ?? [])],
    admin: entry.admin === true || entry.private === true,
  }));
  const components = pieces.map((piece) => ({
    key: componentKey(piece.id),
    title: piece.name,
    always: true,
    resources: [...piece.files, piece.readme, piece.ai].map((file) => `kit-src/${file}`),
    admin: false,
  }));
  return [...fixed, ...components];
}
