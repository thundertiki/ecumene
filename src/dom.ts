// Page elements and small page state that several modules share.
export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Phones get the bottom sheet, wider screens the right-hand card (the same width as in style.css). */
export const phone = window.matchMedia('(max-width: 640px)');
export const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Keep the info card above the date bar, whose height depends on the device's font size and safe area. The bar is
// hidden on phones during a tour; the card then goes down to the edge.
const timebar = document.querySelector<HTMLElement>('.timebar')!;
export const barSpace = () => (timebar.offsetHeight ? Math.ceil(window.innerHeight - timebar.getBoundingClientRect().top) : 0);
new ResizeObserver(() => document.documentElement.style.setProperty('--timebar-h', `${barSpace()}px`)).observe(timebar);

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function showToast(msg: string) {
  const toast = $('toast');
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 4000);
}

export function hideToast() {
  $('toast').hidden = true;
}
