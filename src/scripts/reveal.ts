// Поява блоків при скролі: зсув знизу на 30px + прозорість 0 → 1, 0.6 с.
// [data-reveal] — окремий блок; [data-reveal-stagger] — сітка, діти з'являються по черзі (0.1 с).
import { gsap, ScrollTrigger } from './gsap';

const FROM = { y: 30, opacity: 0 };
const TO = { y: 0, opacity: 1, duration: 0.6, ease: 'power2.out' };

gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.fromTo(el, FROM, { ...TO, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });

  gsap.utils.toArray<HTMLElement>('[data-reveal-stagger]').forEach((grid) => {
    gsap.fromTo(grid.children, FROM, {
      ...TO,
      stagger: 0.1,
      scrollTrigger: { trigger: grid, start: 'top 90%', once: true },
    });
  });

  return () => document.documentElement.classList.remove('js-motion');
});

// Після завантаження шрифтів і зображень позиції тригерів можуть зміститися
window.addEventListener('load', () => ScrollTrigger.refresh());
