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

  if (!url) {
    unavailable();
    return;
  }
  const work = galleryData.portfolioItems().find(item => artFavorites.keyFor(item.src) === key);
  const entry = galleryData.notebookEntries().find(item =>
    artFavorites.keyFor('../assets/images/notebook/' + item.image) === key
  );
  const title = work?.alt || (entry ? 'Art by ' + entry.artist : 'Artwork');
  image.alt = title;
  image.onerror = unavailable;
  image.src = url;
  figure.querySelector('figcaption p').textContent = title;
  figure.hidden = false;
  artFavorites.show(figure.querySelector('.favorite-toggle'), url);
  discussion.dataset.comments = 'art:' + key;
  discussion.hidden = false;
})();
