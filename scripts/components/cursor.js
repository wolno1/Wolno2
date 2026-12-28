const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let lastSpark = 0;
let silverSpark = false;

document.addEventListener('pointermove', event => {
  if (event.target.closest('.drawing-frame')) return;
  if (event.pointerType !== 'mouse' || reducedMotion.matches || document.querySelector('dialog[open], [role=dialog][aria-hidden=false]')) return;
  if (event.timeStamp - lastSpark < 32) return;
  lastSpark = event.timeStamp;

  const spark = document.createElement('span');
  spark.className = 'cursor-spark';
  spark.classList.toggle('silver', silverSpark);
  silverSpark = !silverSpark;
  spark.style.left = event.clientX + 'px';
  spark.style.top = event.clientY + 'px';
  spark.setAttribute('aria-hidden', 'true');
  spark.addEventListener('animationend', () => spark.remove(), { once: true });
  spark.addEventListener('animationcancel', () => spark.remove(), { once: true });
  document.body.append(spark);
}, { passive: true });
