// Animation catalog shared by the admin dashboard and the display player.

export interface AnimationDef {
  id: string
  label: string
  hint: string
}

export const ANIMATIONS: AnimationDef[] = [
  { id: "fade", label: "Fade", hint: "Smooth cross-fade" },
  { id: "fadeDark", label: "Fade through black", hint: "Fade out to black, fade in" },
  { id: "slideLeft", label: "Slide left", hint: "Next banner glides in from the right" },
  { id: "slideRight", label: "Slide right", hint: "Next banner glides in from the left" },
  { id: "slideUp", label: "Slide up", hint: "Next banner glides in from below" },
  { id: "slideDown", label: "Slide down", hint: "Next banner glides in from above" },
  { id: "zoomIn", label: "Zoom in", hint: "Next banner zooms toward you" },
  { id: "zoomOut", label: "Zoom out", hint: "Next banner shrinks into place" },
  { id: "kenBurns", label: "Ken Burns", hint: "Slow cinematic pan and zoom while shown" },
  { id: "flipX", label: "Flip horizontal", hint: "3D flip around the vertical axis" },
  { id: "flipY", label: "Flip vertical", hint: "3D flip around the horizontal axis" },
  { id: "cube", label: "3D cube", hint: "Banners rotate like cube faces" },
  { id: "rotate", label: "Rotate in", hint: "Next banner swings in with rotation" },
  { id: "blur", label: "Blur dissolve", hint: "Focus pull between banners" },
  { id: "wipeRight", label: "Wipe right", hint: "Hard edge sweeps across the screen" },
  { id: "wipeLeft", label: "Wipe left", hint: "Hard edge sweeps in from the right" },
  { id: "wipeUp", label: "Wipe up", hint: "Hard edge sweeps upward" },
  { id: "wipeDown", label: "Wipe down", hint: "Hard edge sweeps down from the top" },
  { id: "revealUp", label: "Reveal up", hint: "Banner rises out of a masked window" },
  { id: "revealRight", label: "Reveal right", hint: "Banner slides out from a masked window" },
  { id: "revealDown", label: "Reveal down", hint: "Banner drops out of a masked window" },
  { id: "curtain", label: "Curtain", hint: "Opens from the center like theater curtains" },
  { id: "diagonalWipe", label: "Diagonal wipe", hint: "A diagonal edge sweeps across the screen" },
  { id: "bounce", label: "Bounce in", hint: "Playful spring landing" },
  { id: "ripple", label: "Ripple", hint: "Scale and blur ripple effect" },
]

export const RANDOM_TRANSITION = "random"

const VALID_IDS = new Set(ANIMATIONS.map((a) => a.id))

export function isValidTransition(id: string | null | undefined): boolean {
  return !!id && (id === RANDOM_TRANSITION || VALID_IDS.has(id))
}

/** Resolve a transition preference to a concrete animation id ("random" picks one). */
export function resolveTransition(
  pref: string | null | undefined,
  exclude?: string
): string {
  if (!pref || pref === RANDOM_TRANSITION) {
    const pool = exclude
      ? ANIMATIONS.filter((a) => a.id !== exclude)
      : ANIMATIONS
    const list = pool.length ? pool : ANIMATIONS
    return list[Math.floor(Math.random() * list.length)].id
  }
  return VALID_IDS.has(pref) ? pref : "fade"
}

export function animationLabel(id: string | null | undefined): string {
  if (!id || id === RANDOM_TRANSITION) return "Random"
  return ANIMATIONS.find((a) => a.id === id)?.label ?? id
}
