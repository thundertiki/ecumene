// The ⋯ menu.
import { $ } from './dom';

export class Menu {
  private el = $('more-menu');
  private btn = $('more-btn');

  constructor() {
    this.btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.set(this.el.hidden as boolean);
    });
    this.el.addEventListener('click', () => this.set(false));
    document.addEventListener('click', (e) => {
      if (!this.el.hidden && !this.el.contains(e.target as Node)) this.set(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.set(false); });
  }

  close = () => this.set(false);

  private set(open: boolean) {
    this.el.hidden = !open;
    this.btn.setAttribute('aria-expanded', String(open));
  }
}
