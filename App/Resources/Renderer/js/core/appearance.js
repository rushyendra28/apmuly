// Dark / light looks. Each theme has a native look; the viewer can pick the other one for every theme.

export const APPEARANCES = Object.freeze(['dark', 'light']);

/** The look each theme has when the viewer hasn't picked one. */
export const NATIVE_APPEARANCE = Object.freeze({ kinetic: 'dark', grunge: 'light', paper: 'light', press: 'light', signal: 'dark', relief: 'dark' });

export const isAppearance = (name) => APPEARANCES.includes(name);

/** The look on screen: the viewer's pick, else the theme's own. */
export function effectiveAppearance(preference, themeName) {
  return isAppearance(preference) ? preference : NATIVE_APPEARANCE[themeName] ?? 'dark';
}

export const otherAppearance = (appearance) => (appearance === 'light' ? 'dark' : 'light');

/** 1 when a theme drawn in its native look must be flipped to show `appearance`, else 0. */
export function flipAmount(appearance, themeName) {
  return appearance === (NATIVE_APPEARANCE[themeName] ?? 'dark') ? 0 : 1;
}
