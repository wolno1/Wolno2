'use strict';

const stampTracks = document.querySelectorAll('.stamp-track');
const stampToggle = document.querySelector('.stamp-toggle');
for (const track of stampTracks) {
  const row = track.firstElementChild;
  if (row.childElementCount < 2) continue;

  const stamps = [...row.children];
  for (let i = stamps.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [stamps[i], stamps[j]] = [stamps[j], stamps[i]];
  }
  row.replaceChildren(...stamps);

  const repeat = row.cloneNode(true);
  repeat.setAttribute('aria-hidden', 'true');
  repeat.querySelectorAll('a').forEach(link => link.tabIndex = -1);
  track.append(repeat);
}

stampToggle.addEventListener('click', () => {
  const paused = stampToggle.closest('.decorations').classList.toggle('paused');
  stampToggle.textContent = paused ? '▶' : 'Ⅱ';
  stampToggle.setAttribute('aria-label', paused ? 'Play web goodies' : 'Pause web goodies');
});

const buttonCode = document.getElementById('button-code');
const copyStatus = document.getElementById('copy-status');
buttonCode.addEventListener('click', () => buttonCode.select());
document.getElementById('copy-button-code').addEventListener('click', async () => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(buttonCode.value);
    } else {
      buttonCode.select();
      if (!document.execCommand('copy')) throw new Error('Copy unavailable');
    }
    copyStatus.textContent = 'Code copied!';
  } catch {
    buttonCode.focus();
    buttonCode.select();
    copyStatus.textContent = 'Copy the selected code manually.';
  }
});

const filters = document.querySelectorAll('[data-filter]');
const gallery = document.querySelector('.gallery');
const works = galleryData.portfolioItems().filter(work => work.content === 'safe');
const viewer = document.querySelector('dialog[aria-labelledby="art-title"]');
const fullImage = viewer.querySelector('img');
const title = document.getElementById('art-title');
viewer.addEventListener('close', () => artFavorites.close());

function showRecentWorks(filter) {
  const tag = filter.dataset.filter;
  const recent = works.filter(work => tag === 'all' || work.tags.includes(tag)).slice(0, 6);
  filters.forEach(item => item.setAttribute('aria-pressed', String(item === filter)));
  gallery.replaceChildren();

  for (const work of recent) {
    const button = document.createElement('button');
    button.className = 'art';
    button.type = 'button';
    artFavorites.mark(button, work.src);
    const description = document.createElement('template');
    description.innerHTML = work.descriptionHtml || '';
    const caption = work.title || description.content.textContent.split(', ArtFight')[0].trim()
      || work.displayDate;
    const image = document.createElement('img');
    image.src = work.thumbnailSrc;
    image.alt = '';
    image.onerror = () => {
      image.onerror = null;
      image.src = work.src;
    };
    button.append(image, caption);
    button.addEventListener('click', () => {
      title.textContent = caption;
      fullImage.alt = work.alt;
      fullImage.src = work.src;
      artFavorites.show(viewer.querySelector('.favorite-toggle'), work.src);
      viewer.showModal();
    });
    gallery.append(button);
  }
}

filters.forEach(filter => filter.addEventListener('click', () => showRecentWorks(filter)));
showRecentWorks(document.querySelector('[data-filter][aria-pressed="true"]'));

const latest = galleryData.notebookEntries()[0];
if (latest) {
  const preview = document.querySelector('.notebook-preview');
  const image = preview.querySelector('img');
  image.alt = 'Drawing by ' + latest.artist;
  image.src = galleryData.notebookThumbnail(latest);
  image.hidden = false;
  image.onerror = () => {
    image.onerror = null;
    image.src = 'assets/images/notebook/' + encodeURIComponent(latest.image);
  };
  preview.querySelector('p').textContent += ' This drawing is by ' + latest.artist + '.';
  preview.querySelector('a').search = '?drawing=' + encodeURIComponent(latest.id);
}
