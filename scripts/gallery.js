'use strict';

const galleryData = (() => {
  const images = new URL('../assets/images/', document.currentScript.src);

  function newestFirst(entries) {
    // Keep the author's order for entries with the same date.
    return [...entries].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function portfolioItems() {
    const formatter = new Intl.DateTimeFormat('en-US', {
      month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
    });
    const items = Array.isArray(window.portfolioItems) ? window.portfolioItems : [];
    return newestFirst(items).map(item => {
      const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(item.date || '')
        ? Date.parse(item.date + 'T00:00:00Z')
        : 0;
      const thumbnail = item.file.split('/').pop().replace(/\.[^.]+$/, '.jpg');
      return {
        ...item,
        content: item.tags?.includes('Suggestive') ? 'suggestive' : 'safe',
        displayDate: dateValue ? formatter.format(new Date(dateValue)) : 'Date to edit',
        src: new URL('portfolio/' + item.file, images).href,
        thumbnailSrc: new URL('portfolio-thumbnails/' + thumbnail, images).href,
        alt: item.alt || 'Portfolio artwork from ' + (item.date || 'an unknown date'),
        description: item.description || 'Description to edit.',
        tags: Array.isArray(item.tags) ? item.tags : []
      };
    });
  }

  function notebookEntries() {
    return newestFirst(window.notebookEntries || []);
  }

  function notebookThumbnail(entry) {
    return new URL('notebook/thumbnails/' + encodeURIComponent(entry.id) + '.jpg?v=3', images).href;
  }

  return { portfolioItems, notebookEntries, notebookThumbnail };
})();
