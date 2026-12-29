'use strict';

(function () {
  const key = new URLSearchParams(location.search).get('work');
  const url = key && artFavorites.sourceFor(key);
  const figure = document.querySelector('.artwork-page-image');
  const image = figure.querySelector('img');
  const discussion = document.getElementById('comments');

  function unavailable() {
    document.getElementById('artwork-status').hidden = false;
    figure.hidden = true;
    discussion.hidden = true;
    discussion.dataset.comments = '';
    artFavorites.close();
  }

  function show(src, title) {
    document.getElementById('artwork-status').hidden = true;
    image.alt = title;
    image.onerror = unavailable;
    image.src = src;
    figure.querySelector('figcaption p').textContent = title;
    figure.hidden = false;
    artFavorites.show(figure.querySelector('.favorite-toggle'), key);
    discussion.dataset.comments = 'art:' + key;
    discussion.hidden = false;
  }

  if (artFavorites.drawingId(key)) {
    figure.dataset.drawing = artFavorites.drawingId(key);
    artFavorites.watchDrawing(key, drawing => {
      if (drawing) show(drawing.url, drawing.title);
      else unavailable();
    });
    return;
  }
  if (!url) {
    unavailable();
    return;
  }
  const work = galleryData.portfolioItems().find(item => artFavorites.keyFor(item.src) === key);
  const entry = galleryData.notebookEntries().find(item =>
    artFavorites.keyFor('../assets/images/notebook/' + item.image) === key
  );
  const title = work?.alt || (entry ? 'Art by ' + entry.artist : 'Artwork');
  show(url, title);
})();
