export type ThemePreference = 'system' | 'light' | 'dark'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_KEY = 'tnt-theme'

/**
 * Script en ligne exécuté dans le <head>, avant le premier affichage : il pose la classe `dark`
 * sur <html> selon le choix mémorisé (ou la préférence du système), ce qui évite tout éclair blanc.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_KEY}',p=localStorage.getItem(k)||'system';var d=p==='dark'||(p!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var e=document.documentElement;e.classList.toggle('dark',d);e.style.colorScheme=d?'dark':'light'}catch(e){}})()`
