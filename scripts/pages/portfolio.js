'use strict';

(function () {
    const BEST_TAG = 'Best works';
    const FILTER_TAGS = [
        'Digital Art',
        'Traditional Art',
        'OC',
        'Inu-sual Feelings',
        'Hop-E',
        'ArtFight',
        "Other's OCs",
        'Fanart',
        'Splatoon',
        'Bulletin Board Art',
        'Commissions',
        'COTW',
        'WOTW'
    ];

    document.addEventListener('DOMContentLoaded', () => {
        const grid = document.getElementById('portfolioGrid');
        const filters = document.getElementById('portfolioTagFilters');
        const count = document.getElementById('portfolioResultCount');
        const empty = document.getElementById('portfolioEmpty');
        const clear = document.getElementById('portfolioClearFilters');
        const yearJump = document.getElementById('portfolioYearJump');
        const filterToggle = document.getElementById('portfolioFilterToggle');
        const filterPanel = document.getElementById('portfolioFilterPanel');
        const mobileCount = document.getElementById('portfolioMobileCount');
        const lightbox = document.getElementById('portfolioLightbox');

        if (!grid || !filters || !count || !empty || !clear || !yearJump ||
            !filterToggle || !filterPanel || !mobileCount || !lightbox) return;

        const state = {
            items: galleryData.portfolioItems(),
            visibleItems: [],
            mode: 'best',
            content: new Set(['safe']),
            selectedTags: new Set(),
            currentIndex: -1,
            lastTrigger: null,
            keyListener: null
        };

        const render = () => renderGallery(grid, count, empty, yearJump, mobileCount, state);
        renderFilterOptions(filters, state, render);
        setupMobileFilters(filterToggle, filterPanel);
        filterPanel.addEventListener('change', (event) => {
            const input = event.target;
            if (input.name === 'portfolioContent') {
                if (input.checked) state.content.add(input.value);
                else state.content.delete(input.value);
            } else if (input.name === 'portfolioMode' && input.checked) {
                state.mode = input.value;
            } else {
                return;
            }
            render();
        });
        clear.addEventListener('click', () => {
            state.selectedTags.clear();
            filters.querySelectorAll('input').forEach((input) => { input.checked = false; });
            render();
        });

        setupLightbox(lightbox, state);
        const requested = new URLSearchParams(location.search).get('art');
        const selected = state.items.find(item => item.file === requested && state.content.has(item.content));
        if (selected) {
            state.mode = 'all';
            filterPanel.querySelector('[name="portfolioMode"][value="all"]').checked = true;
        }
        render();
        if (selected) {
            const index = state.visibleItems.indexOf(selected);
            if (index >= 0) openLightbox(state, index, grid.querySelectorAll('.portfolio-item-button')[index]);
        }
    });

    function renderFilterOptions(container, state, onChange) {
        FILTER_TAGS.forEach((tag) => {
            const label = document.createElement('label');
            label.className = 'filter-option';
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = tag;
            input.addEventListener('change', () => {
                if (input.checked) state.selectedTags.add(tag);
                else state.selectedTags.delete(tag);
                onChange();
            });
            const text = document.createElement('span');
            text.textContent = tag;
            label.append(input, text);
            container.appendChild(label);
        });
    }

    function renderGallery(grid, count, empty, yearJump, mobileCount, state) {
        state.visibleItems = state.items.filter((item) => {
            const matchesMode = state.mode === 'all' || item.tags.includes(BEST_TAG);
            const matchesTags = state.selectedTags.size === 0 ||
                item.tags.some((tag) => state.selectedTags.has(tag));
            return state.content.has(item.content) && matchesMode && matchesTags;
        });

        grid.replaceChildren();
        const years = new Map();
        state.visibleItems.forEach((item, index) => {
            const year = item.date ? item.date.slice(0, 4) : 'Undated';
            if (!years.has(year)) years.set(year, []);
            years.get(year).push({ item, index });
        });

        years.forEach((entries, year) => {
            const group = document.createElement('section');
            group.className = 'portfolio-year-group';
            group.id = `portfolio-year-group-${year}`;
            group.setAttribute('aria-labelledby', `portfolio-year-${year}`);

            const heading = document.createElement('h2');
            heading.className = 'window-head portfolio-year-heading';
            heading.id = `portfolio-year-${year}`;
            heading.textContent = year;

            const yearGrid = document.createElement('div');
            yearGrid.className = 'portfolio-year-grid';
            entries.forEach(({ item, index }) => {
                const figure = document.createElement('figure');
                figure.className = 'portfolio-item';
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'portfolio-item-button';
                button.dataset.date = item.displayDate;
                artFavorites.mark(button, item.src);
                button.setAttribute('aria-label', `Open artwork from ${item.displayDate}`);
                button.addEventListener('click', () => openLightbox(state, index, button));
                const image = document.createElement('img');
                image.src = item.thumbnailSrc;
                image.alt = item.alt;
                image.loading = 'lazy';
                image.decoding = 'async';
                image.fetchPriority = index < 8 ? 'high' : 'low';
                button.appendChild(image);
                figure.appendChild(button);
                yearGrid.appendChild(figure);
            });

            group.append(heading, yearGrid);
            grid.appendChild(group);
        });

        renderYearJump(yearJump, years);

        const total = state.visibleItems.length;
        count.textContent = `${total} ${total === 1 ? 'artwork' : 'artworks'}`;
        mobileCount.textContent = String(total);
        empty.hidden = total !== 0;
        grid.hidden = total === 0;
    }

    function setupMobileFilters(toggle, panel) {
        const close = () => {
            toggle.setAttribute('aria-expanded', 'false');
            panel.classList.remove('is-open');
        };

        toggle.addEventListener('click', () => {
            const willOpen = toggle.getAttribute('aria-expanded') !== 'true';
            toggle.setAttribute('aria-expanded', String(willOpen));
            panel.classList.toggle('is-open', willOpen);
        });

        panel.addEventListener('click', (event) => {
            if (event.target.closest('.year-jump-button')) close();
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth > 800) close();
        });
    }

    function renderYearJump(container, years) {
        container.replaceChildren();
        years.forEach((entries, year) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'aero-button year-jump-button';
            button.textContent = year;
            button.setAttribute('aria-label', `Jump to ${year}, ${entries.length} artworks`);
            button.addEventListener('click', () => {
                const target = document.getElementById(`portfolio-year-group-${year}`);
                if (!target) return;
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                target.classList.add('is-highlighted');
                window.setTimeout(() => target.classList.remove('is-highlighted'), 1200);
            });
            container.appendChild(button);
        });
    }

    function setupLightbox(lightbox, state) {
        const image = document.getElementById('lightboxImage');
        const description = document.getElementById('lightboxDescription');
        const date = document.getElementById('lightboxDate');
        const previous = lightbox.querySelector('.lightbox-prev');
        const next = lightbox.querySelector('.lightbox-next');
        const close = lightbox.querySelector('.lightbox-close');
        if (!image || !description || !date || !previous || !next || !close) return;

        const render = () => {
            const item = state.visibleItems[state.currentIndex];
            if (!item) return;
            image.src = item.src;
            image.alt = item.alt;
            artFavorites.show(lightbox.querySelector('.favorite-toggle'), item.src);
            if (item.descriptionHtml) {
                description.innerHTML = item.descriptionHtml;
            } else {
                description.textContent = item.description;
            }
            date.textContent = item.displayDate;
            const disabled = state.visibleItems.length <= 1;
            previous.disabled = disabled;
            next.disabled = disabled;
        };
        const navigate = (direction) => {
            if (state.currentIndex < 0 || !state.visibleItems.length) return;
            state.currentIndex = (state.currentIndex + direction + state.visibleItems.length) % state.visibleItems.length;
            render();
        };
        const closeLightbox = () => {
            artFavorites.close();
            lightbox.classList.remove('active');
            lightbox.setAttribute('aria-hidden', 'true');
            document.body.classList.remove('portfolio-lightbox-open');
            if (state.keyListener) document.removeEventListener('keydown', state.keyListener);
            state.keyListener = null;
            state.currentIndex = -1;
            if (state.lastTrigger) state.lastTrigger.focus();
        };

        previous.addEventListener('click', () => navigate(-1));
        next.addEventListener('click', () => navigate(1));
        close.addEventListener('click', closeLightbox);
        lightbox.addEventListener('click', (event) => {
            if (event.target === lightbox) closeLightbox();
        });

        state.openLightbox = (index, trigger) => {
            state.currentIndex = index;
            state.lastTrigger = trigger;
            lightbox.classList.add('active');
            lightbox.setAttribute('aria-hidden', 'false');
            document.body.classList.add('portfolio-lightbox-open');
            render();
            close.focus();
            state.keyListener = (event) => {
                if (event.key === 'Escape') closeLightbox();
                if (event.target.closest('textarea, input, select')) return;
                if (event.key === 'ArrowLeft') navigate(-1);
                if (event.key === 'ArrowRight') navigate(1);
            };
            document.addEventListener('keydown', state.keyListener);
        };
    }

    function openLightbox(state, index, trigger) {
        if (typeof state.openLightbox === 'function') state.openLightbox(index, trigger);
    }
})();
