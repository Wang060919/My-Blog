// Subtle pointer-driven 3D tilt for project cards on fine pointers.
export function initCardTilt(reduced) {
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  if (reduced.matches || !fine.matches) return;

  const reset = card => {
    delete card.dataset.tilt;
    card.style.removeProperty('--tilt-x');
    card.style.removeProperty('--tilt-y');
  };

  document.querySelectorAll('.project-card').forEach(card => {
    card.addEventListener('pointermove', event => {
      if (reduced.matches || !fine.matches) { reset(card); return; }
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / Math.max(rect.width, 1);
      const y = (event.clientY - rect.top) / Math.max(rect.height, 1);
      card.dataset.tilt = '';
      card.style.setProperty('--tilt-x', `${((x - 0.5) * 8).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${((0.5 - y) * 6).toFixed(2)}deg`);
    });
    card.addEventListener('pointerleave', () => reset(card));
    // Clear tilt before View Transitions capture snapshots.
    card.addEventListener('click', () => reset(card));
  });
}
