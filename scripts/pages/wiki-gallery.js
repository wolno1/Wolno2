'use strict';

(function () {
  const images = [...document.querySelectorAll('.gallery-item .wiki-slot img')];
  if (!images.length) return;

  const viewer = document.createElement('dialog');
  viewer.className = 'wiki-lightbox';
  viewer.setAttribute('aria-label', 'Artwork viewer');
  viewer.innerHTML = `
    <button class="aero-button lightbox-close" aria-label="Close">×</button>
    <button class="aero-button lightbox-nav lightbox-prev" aria-label="Previous image">❮</button>
    <figure class="lightbox-figure">
      <img alt="">
      <button class="aero-button favorite-toggle" type="button"></button>
      <figcaption class="lightbox-caption"></figcaption>
    </figure>
    <button class="aero-button lightbox-nav lightbox-next" aria-label="Next image">❯</button>`;
  document.body.append(viewer);

  const fullImage = viewer.querySelector('img');
  const caption = viewer.querySelector('figcaption');
  let current = 0;

  function source(image) {
    return image.dataset.drawing ? 'drawing%2F' + image.dataset.drawing : image.dataset.full || image.src;
  }

  function show(index) {
    const available = images.filter(item => !item.closest('figure').hidden);
    if (!available.length) return;
    viewer.querySelectorAll('.lightbox-nav').forEach(nav => { nav.hidden = available.length === 1; });
    const direction = index < current ? -1 : 1;
    current = (index + images.length) % images.length;
    while (images[current].closest('figure').hidden) {
      current = (current + direction + images.length) % images.length;
    }
    const image = images[current];
    fullImage.src = image.dataset.full || image.src;
    artFavorites.show(viewer.querySelector('.favorite-toggle'), source(image));
    fullImage.alt = image.alt;
    const credit = image.closest('figure').querySelector('figcaption');
    caption.replaceChildren(...Array.from(credit.childNodes, node => node.cloneNode(true)));
    caption.hidden = !caption.textContent.trim();
  }

  images.forEach((image, index) => {
    const slot = image.closest('.wiki-slot');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gallery-item-button';
    artFavorites.mark(button, source(image));
    if (image.dataset.drawing) {
      const figure = image.closest('figure');
      const credit = figure.querySelector('figcaption');
      const customCredit = credit.textContent.trim();
      figure.hidden = true;
      if (artFavorites.drawingId(source(image))) {
        artFavorites.watchDrawing(source(image), drawing => {
          figure.hidden = !drawing;
          if (!drawing) {
            image.removeAttribute('src');
            if (viewer.open && current === index) viewer.close();
            return;
          }
          image.src = drawing.url;
          if (!customCredit) credit.textContent = drawing.title;
          image.alt = customCredit || drawing.title;
          button.setAttribute('aria-label', 'View ' + image.alt);
        });
      }
    }
    button.setAttribute('aria-label', 'View ' + (image.alt || slot.dataset.label));
    slot.replaceWith(button);
    button.append(slot);
    button.addEventListener('click', () => {
      if (button.closest('figure').hidden) return;
      show(index);
      viewer.showModal();
    });
  });

  viewer.querySelector('.lightbox-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => artFavorites.close());
  viewer.querySelector('.lightbox-prev').addEventListener('click', () => show(current - 1));
  viewer.querySelector('.lightbox-next').addEventListener('click', () => show(current + 1));
  viewer.addEventListener('keydown', event => {
    if (event.target.closest('textarea, input, select')) return;
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
})();
