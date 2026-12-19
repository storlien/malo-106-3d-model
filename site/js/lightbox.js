/* Full-size photo viewer for the gallery and the photos in a logbook entry.
   Click a photo to open it; Esc or the × closes, ← and → (or swipe) step through, clicking beside the photo closes. */
(function () {
  const links = [...document.querySelectorAll('.gallery a, .prose figure img, .prose p img')];
  if (!links.length) return;
  const items = links.map(el => {
    const img = el.tagName === 'IMG' ? el : el.querySelector('img'), fig = el.closest('figure');
    const cap = fig && fig.querySelector('figcaption') ? fig.querySelector('figcaption').textContent : img.alt;
    return { el, src: el.tagName === 'A' ? el.href : img.currentSrc || img.src, cap };
  });
  const box = document.createElement('dialog');
  box.className = 'lightbox';
  box.innerHTML = '<figure><img alt=""><figcaption></figcaption></figure>' +
    '<button class="lb-close" aria-label="Close">×</button><button class="lb-prev" aria-label="Previous photo">‹</button><button class="lb-next" aria-label="Next photo">›</button>' +
    '<span class="lb-count"></span>';
  document.body.append(box);
  const img = box.querySelector('img'), cap = box.querySelector('figcaption'), count = box.querySelector('.lb-count');
  let i = 0;
  function show(n) {
    i = (n + items.length)%items.length;
    img.src = items[i].src; img.alt = items[i].cap || ''; cap.textContent = items[i].cap || '';
    count.textContent = items.length > 1 ? `${i + 1} / ${items.length}` : '';
    box.classList.toggle('single', items.length < 2);
  }
  items.forEach((it, n) => {
    it.el.style.cursor = 'zoom-in';
    it.el.addEventListener('click', e => { e.preventDefault(); show(n); box.showModal(); });
  });
  box.querySelector('.lb-close').onclick = () => box.close();
  box.querySelector('.lb-prev').onclick = () => show(i - 1);
  box.querySelector('.lb-next').onclick = () => show(i + 1);
  box.addEventListener('click', e => { if (e.target === box || e.target.tagName === 'FIGURE') box.close(); });
  document.addEventListener('keydown', e => {
    if (!box.open) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(i + 1); }
  });                                                      // Esc closes a <dialog> by itself
  let x0 = null;
  box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1));
  });
})();
