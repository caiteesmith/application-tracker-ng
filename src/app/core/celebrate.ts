/** A short confetti burst in the brand gradient colors. Skipped when the user prefers reduced motion. */
export function celebrate(origin?: { x: number; y: number }): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 3;
  const colors = ['var(--g1)', 'var(--g2)', 'var(--g3)', '#ffd65c'];

  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');

  for (let i = 0; i < 48; i++) {
    const piece = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const power = 120 + Math.random() * 220;
    piece.style.left = `${x}px`;
    piece.style.top = `${y}px`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--dx', `${Math.cos(angle) * power}px`);
    piece.style.setProperty('--dy', `${Math.sin(angle) * power - 140}px`);
    piece.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    piece.style.animationDelay = `${Math.random() * 60}ms`;
    if (i % 3 === 0) piece.classList.add('round');
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 1400);
}

/** True when a status change means good news worth celebrating. */
export function isWin(status: string, previous?: string | null): boolean {
  const wins = ['Offer', 'Accepted'];
  return wins.includes(status) && previous !== status;
}
