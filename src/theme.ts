/**
 * Every colour, type size, corner and motion time in the game.
 *
 * CSS reads these as custom properties (--color-ink, --font-size-body,
 * --motion-screen-ms); Phaser scenes import this object. Restyling a game
 * means editing this file and nothing else.
 */
export const theme = {
  colors: {
    /** Text on light panels, and the darkest outlines. */
    ink: '#2b1a3d',
    /** Panels, text on top of dark or coloured areas, and the cut-paper edge round everything in the scene. */
    panel: '#fff6e6',
    /** The main button on a screen, and the path the runner runs on. */
    primary: '#6f3596',
    /** Start, carry on, correct. */
    go: '#0f7550',
    /** Stop, leave. */
    stop: '#b8323e',
    /** Flags that have been reached, progress, and the keyboard-focus ring. */
    highlight: '#ffc53d',
    /** Behind the menus. Light words sit on it, so it stays dark. */
    background: '#3a1d57',

    // The scene: an evening made of cut paper. Purple is safe to run on, green
    // is prickly, blue is wet, and pink is for collecting.
    sky: '#ffd9ac',
    farHill: '#ffbd92',
    nearHill: '#f4937f',
    pebble: '#5a2780',
    block: '#9a63c2',
    plant: '#17805a',
    water: '#3b9fe0',
    gem: '#e0246f',
  },
  font: {
    family: "'Fredoka Variable', ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif",
    /** Pixels when the game is shown at 1280x720. */
    sizes: { small: 24, body: 32, button: 36, title: 104 },
  },
  /** Corner radius of buttons and panels, in pixels. */
  radius: 28,
  motion: {
    /** How long a button takes to press in or spring back. */
    pressMs: 110,
    /** How long a change of screen takes, from start to finish. */
    screenMs: 420,
  },
} as const;

export type Theme = typeof theme;
