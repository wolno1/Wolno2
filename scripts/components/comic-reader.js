'use strict';

(function() {
	const DISPLAY_MODES = {
		CHAPTER: 'chapter',
		ALL: 'all'
	};

	document.addEventListener('DOMContentLoaded', initializeReader);

	function initializeReader() {
		const config = window.comicsConfig;
		if (!config) {
			console.error('Comic configuration is missing. Ensure comics-config.js is loaded before comic-reader.js.');
			return;
		}

		const ui = {
			comicSelect: document.getElementById('comicSelect'),
			chapterSelect: document.getElementById('chapterSelect'),
			languageSelect: document.getElementById('languageSelect'),
			displaySelect: document.getElementById('displaySelect'),
			pagesContainer: document.getElementById('comicPages'),
			title: document.getElementById('readerTitle'),
			summary: document.getElementById('readerSummary')
		};

		if (!ui.comicSelect || !ui.chapterSelect || !ui.languageSelect || !ui.displaySelect || !ui.pagesContainer) {
			console.error('Comic reader controls are not available in the DOM.');
			return;
		}

		const languages = normalizeLanguages(config.languages);
		const comics = normalizeComics(config.comics);

		const state = getInitialState(config, comics, languages);

		populateComicOptions(ui.comicSelect, comics.list);
		populateLanguageOptions(ui.languageSelect, languages.list);

		syncSelectValue(ui.comicSelect, state.comicId);
		syncSelectValue(ui.languageSelect, state.language);
		syncSelectValue(ui.displaySelect, state.displayMode);
		updateChapterOptions(ui.chapterSelect, state, comics);

		render(ui, state, comics, languages);
		updateUrl(state);
		updatePageTitle(state, comics);

		// Keyboard navigation
		document.addEventListener('keydown', (e) => {
			// Ignore when user is interacting with a form control
			if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
				return;
			}

			const comic = comics.map.get(state.comicId);
			if (!comic) return;

			if (e.key === 'ArrowRight' && state.displayMode === DISPLAY_MODES.CHAPTER) {
				const chapter = comic.chapters.find(ch => ch.id === state.chapterId);
				const idx = comic.chapters.indexOf(chapter);
				if (idx < comic.chapters.length - 1) {
					e.preventDefault();
					state.chapterId = comic.chapters[idx + 1].id;
					syncSelectValue(ui.chapterSelect, state.chapterId);
					render(ui, state, comics, languages);
					updateUrl(state);
					updatePageTitle(state, comics);
					ui.pagesContainer.scrollIntoView({ behavior: 'smooth' });
				}
			} else if (e.key === 'ArrowLeft' && state.displayMode === DISPLAY_MODES.CHAPTER) {
				const chapter = comic.chapters.find(ch => ch.id === state.chapterId);
				const idx = comic.chapters.indexOf(chapter);
				if (idx > 0) {
					e.preventDefault();
					state.chapterId = comic.chapters[idx - 1].id;
					syncSelectValue(ui.chapterSelect, state.chapterId);
					render(ui, state, comics, languages);
					updateUrl(state);
					updatePageTitle(state, comics);
					ui.pagesContainer.scrollIntoView({ behavior: 'smooth' });
				}
			} else if (e.key === 'Escape') {
				window.location.href = document.querySelector('.reader-back').href;
			}
		});

		// Scroll-to-top button
		createScrollToTopButton();

		ui.comicSelect.addEventListener('change', () => {
			const selectedId = ui.comicSelect.value;
			if (!comics.map.has(selectedId)) {
				return;
			}

			state.comicId = selectedId;
			const comic = comics.map.get(state.comicId);
			state.chapterId = comic.chapters[0]?.id || '';

			updateChapterOptions(ui.chapterSelect, state, comics);
			render(ui, state, comics, languages);
			updateUrl(state);
			updatePageTitle(state, comics);
		});

		ui.chapterSelect.addEventListener('change', () => {
			state.chapterId = ui.chapterSelect.value;
			render(ui, state, comics, languages);
			updateUrl(state);
			updatePageTitle(state, comics);
		});

		ui.languageSelect.addEventListener('change', () => {
			const newLanguage = ui.languageSelect.value;
			if (!languages.map.has(newLanguage)) {
				return;
			}

			state.language = newLanguage;
			render(ui, state, comics, languages);
			updateUrl(state);
			updatePageTitle(state, comics);
		});

		ui.displaySelect.addEventListener('change', () => {
			const mode = ui.displaySelect.value;
			state.displayMode = mode === DISPLAY_MODES.ALL ? DISPLAY_MODES.ALL : DISPLAY_MODES.CHAPTER;

			if (state.displayMode === DISPLAY_MODES.CHAPTER) {
				ensureChapterFallback(state, comics);
			}

			toggleChapterAvailability(ui.chapterSelect, state.displayMode === DISPLAY_MODES.ALL);
			render(ui, state, comics, languages);
			updateUrl(state);
			updatePageTitle(state, comics);
		});
	}

	function normalizeLanguages(languages = []) {
		const list = languages.map(language => ({
			code: language.code,
			label: language.label,
			folder: language.folder
		}));

		const map = new Map(list.map(language => [language.code, language]));
		return { list, map };
	}

	function normalizeComics(comics = []) {
		const list = comics.map(comic => ({
			...comic,
			chapters: [...(comic.chapters || [])].sort((a, b) => (a.order || 0) - (b.order || 0))
		}));

		const map = new Map(list.map(comic => [comic.id, comic]));
		return { list, map };
	}

	function getInitialState(config, comics, languages) {
		const params = new URLSearchParams(window.location.search);

		const defaultComic = comics.map.has(config.defaultComicId)
			? config.defaultComicId
			: comics.list[0]?.id;

		const defaultLanguage = languages.map.has(config.defaultLanguage)
			? config.defaultLanguage
			: languages.list[0]?.code;

		let comicId = params.get('comic') || defaultComic;
		if (!comics.map.has(comicId)) {
			comicId = defaultComic;
		}

		let language = params.get('lang') || defaultLanguage;
		if (!languages.map.has(language)) {
			language = defaultLanguage;
		}

		let displayMode = params.get('display') || config.defaultDisplayMode || DISPLAY_MODES.CHAPTER;
		if (displayMode !== DISPLAY_MODES.ALL) {
			displayMode = DISPLAY_MODES.CHAPTER;
		}

		const comic = comics.map.get(comicId);
		let chapterId = params.get('chapter') || comic?.chapters[0]?.id || '';
		if (!comic.chapters.some(chapter => chapter.id === chapterId)) {
			chapterId = comic.chapters[0]?.id || '';
		}

		return {
			comicId,
			language,
			displayMode,
			chapterId
		};
	}

	function populateComicOptions(selectElement, comics) {
		selectElement.innerHTML = '';
		comics.forEach(comic => {
			const option = document.createElement('option');
			option.value = comic.id;
			option.textContent = comic.title;
			selectElement.appendChild(option);
		});
	}

	function populateLanguageOptions(selectElement, languages) {
		selectElement.innerHTML = '';
		languages.forEach(language => {
			const option = document.createElement('option');
			option.value = language.code;
			option.textContent = language.label;
			selectElement.appendChild(option);
		});
	}

	function updateChapterOptions(chapterSelect, state, comics) {
		const comic = comics.map.get(state.comicId);
		chapterSelect.innerHTML = '';

		if (!comic) {
			return;
		}

		comic.chapters.forEach(chapter => {
			const option = document.createElement('option');
			option.value = chapter.id;
			option.textContent = chapter.selectLabel || chapter.title;
			chapterSelect.appendChild(option);
		});

		if (!comic.chapters.some(chapter => chapter.id === state.chapterId)) {
			state.chapterId = comic.chapters[0]?.id || '';
		}

		syncSelectValue(chapterSelect, state.chapterId);
		toggleChapterAvailability(chapterSelect, state.displayMode === DISPLAY_MODES.ALL);
	}

	function toggleChapterAvailability(chapterSelect, disabled) {
		chapterSelect.disabled = disabled;
		chapterSelect.setAttribute('aria-disabled', disabled ? 'true' : 'false');
	}

	function ensureChapterFallback(state, comics) {
		const comic = comics.map.get(state.comicId);
		if (!comic) {
			return;
		}

		if (!comic.chapters.some(chapter => chapter.id === state.chapterId)) {
			state.chapterId = comic.chapters[0]?.id || '';
		}
	}

	function render(ui, state, comics, languages) {
		const comic = comics.map.get(state.comicId);
		const language = languages.map.get(state.language);

		if (!comic) {
			ui.pagesContainer.innerHTML = '<p class="reader-message">Select a comic to start reading.</p>';
			return;
		}

		syncSelectValue(ui.chapterSelect, state.chapterId);
		toggleChapterAvailability(ui.chapterSelect, state.displayMode === DISPLAY_MODES.ALL);

		if (ui.title) {
			ui.title.textContent = comic.title;
		}

		if (ui.summary) {
			const displayLabel = state.displayMode === DISPLAY_MODES.ALL ? 'All pages' : 'Per chapter';
			const chapter = comic.chapters.find(chapter => chapter.id === state.chapterId);

			const infoBits = [];
			if (chapter && state.displayMode === DISPLAY_MODES.CHAPTER) {
				infoBits.push(chapter.title);
			}
			if (language) {
				infoBits.push(language.label);
			}
			infoBits.push(displayLabel);

			const infoText = infoBits.join(' · ');
			ui.summary.textContent = comic.summary
				? `${comic.summary} Currently viewing: ${infoText}.`
				: infoText;
		}

		syncSelectValue(ui.languageSelect, state.language);
		syncSelectValue(ui.displaySelect, state.displayMode);

		const discussion = document.getElementById('comments');
		if (discussion) {
			const section = state.displayMode === DISPLAY_MODES.ALL ? 'all' : state.chapterId;
			discussion.dataset.comments = `comic:${comic.id}:${section}`;
		}

		if (state.displayMode === DISPLAY_MODES.CHAPTER) {
			renderSingleChapter(ui, state, comics, languages, language);
		} else {
			renderAllChapters(ui.pagesContainer, comic, state, language, languages);
		}
	}

	function renderSingleChapter(ui, state, comics, languages, language) {
		const comic = comics.map.get(state.comicId);
		const container = ui.pagesContainer;
		const chapter = comic.chapters.find(item => item.id === state.chapterId) || comic.chapters[0];

		if (!chapter) {
			container.innerHTML = '<p class="reader-message">No chapters available yet.</p>';
			return;
		}

		container.innerHTML = '';

		const section = document.createElement('section');
		section.className = 'chapter-section';
		section.id = `${comic.id}-${chapter.id}`;

		const heading = document.createElement('h2');
		heading.className = 'window-head chapter-heading';
		heading.textContent = chapter.title;
		section.appendChild(heading);

		const hasPages = appendPages(section, comic, chapter, state.language, language, languages);
		if (!hasPages) {
			const message = document.createElement('p');
			message.className = 'reader-message';
			const label = language ? language.label : state.language;
			message.textContent = `This chapter is not available in ${label} yet.`;
			section.appendChild(message);
		}

		// Chapter navigation buttons
		const chapterIndex = comic.chapters.indexOf(chapter);
		const navContainer = document.createElement('div');
		navContainer.className = 'chapter-nav-buttons';

		if (chapterIndex > 0) {
			const prevChapter = comic.chapters[chapterIndex - 1];
			const prevBtn = document.createElement('button');
			prevBtn.className = 'aero-button chapter-nav-btn prev-chapter-btn';
			prevBtn.innerHTML = `&larr; ${prevChapter.title}`;
			prevBtn.type = 'button';
			prevBtn.addEventListener('click', () => {
				state.chapterId = prevChapter.id;
				syncSelectValue(ui.chapterSelect, state.chapterId);
				render(ui, state, comics, languages);
				updateUrl(state);
				updatePageTitle(state, comics);
				container.scrollIntoView({ behavior: 'smooth' });
			});
			navContainer.appendChild(prevBtn);
		}

		if (chapterIndex < comic.chapters.length - 1) {
			const nextChapter = comic.chapters[chapterIndex + 1];
			const nextBtn = document.createElement('button');
			nextBtn.className = 'aero-button chapter-nav-btn next-chapter-btn';
			nextBtn.innerHTML = `${nextChapter.title} &rarr;`;
			nextBtn.type = 'button';
			nextBtn.addEventListener('click', () => {
				state.chapterId = nextChapter.id;
				syncSelectValue(ui.chapterSelect, state.chapterId);
				render(ui, state, comics, languages);
				updateUrl(state);
				updatePageTitle(state, comics);
				container.scrollIntoView({ behavior: 'smooth' });
			});
			navContainer.appendChild(nextBtn);
		}

		if (navContainer.children.length > 0) {
			section.appendChild(navContainer);
		}

		container.appendChild(section);

		// Preload next chapter images
		if (chapterIndex < comic.chapters.length - 1) {
			preloadChapterImages(comic, comic.chapters[chapterIndex + 1], state.language);
		}
	}

	function renderAllChapters(container, comic, state, language, languages) {
		container.innerHTML = '';

		let totalPages = 0;
		const fragment = document.createDocumentFragment();

		comic.chapters.forEach((chapter, index) => {
			const section = document.createElement('section');
			section.className = 'chapter-section';
			section.id = `${comic.id}-${chapter.id}`;

			const heading = document.createElement('h2');
			heading.className = 'window-head chapter-heading';
			heading.textContent = chapter.title;
			section.appendChild(heading);

			const hasPages = appendPages(section, comic, chapter, state.language, language, languages);
			if (!hasPages) {
				const message = document.createElement('p');
				message.className = 'reader-message';
				const label = language ? language.label : state.language;
				message.textContent = `No pages published in ${label} for this chapter yet.`;
				section.appendChild(message);
			} else {
				totalPages += countPages(chapter, state.language);
			}

			if (index < comic.chapters.length - 1) {
				const nextChapter = comic.chapters[index + 1];
				const nextBtn = document.createElement('button');
				nextBtn.className = 'aero-button chapter-nav-btn next-chapter-btn';
				nextBtn.innerHTML = `${nextChapter.title} &rarr;`;
				nextBtn.type = 'button';
				nextBtn.addEventListener('click', () => {
					const nextSection = document.getElementById(`${comic.id}-${nextChapter.id}`);
					if (nextSection) {
						nextSection.scrollIntoView({ behavior: 'smooth' });
					}
				});
				section.appendChild(nextBtn);
			}

			fragment.appendChild(section);
		});

		if (!totalPages) {
			const message = document.createElement('p');
			message.className = 'reader-message';
			const label = language ? language.label : state.language;
			message.textContent = `No pages available in ${label} yet. Try another language.`;
			container.appendChild(message);
		}

		container.appendChild(fragment);
	}

	function appendPages(section, comic, chapter, languageCode, language, languages) {
		const pages = (chapter.pages?.[languageCode] || []).slice().sort((a, b) => a - b);
		if (!pages.length) {
			return false;
		}

		const langLabel = language ? language.label : languages.map.get(languageCode)?.label || languageCode;

		const fragment = document.createDocumentFragment();

		pages.forEach(pageNumber => {
			const figure = document.createElement('figure');
			figure.className = 'comic-page';

			const image = document.createElement('img');
			image.loading = 'lazy';
			image.decoding = 'async';
			image.src = buildPageSource(comic, chapter, languageCode, pageNumber);
			image.alt = `${comic.title} - ${chapter.title} - Page ${pageNumber} (${langLabel})`;

			figure.appendChild(image);

			const caption = document.createElement('figcaption');
			caption.className = 'comic-page-caption';
			caption.textContent = `Page ${pageNumber} · ${langLabel}`;
			figure.appendChild(caption);

			fragment.appendChild(figure);
		});

		section.appendChild(fragment);
		return true;
	}

	function countPages(chapter, languageCode) {
		return (chapter.pages?.[languageCode] || []).length;
	}

	function buildPageSource(comic, chapter, languageCode, pageNumber) {
		return `../assets/comics/${comic.slug}/${chapter.id}/${languageCode}/${pageNumber}.png`;
	}

	function syncSelectValue(selectElement, value) {
		if (!selectElement) {
			return;
		}

		if (selectElement.value !== value) {
			selectElement.value = value;
		}
	}

	function updateUrl(state) {
		const params = new URLSearchParams();
		params.set('comic', state.comicId);
		params.set('lang', state.language);
		params.set('display', state.displayMode);

		if (state.displayMode === DISPLAY_MODES.CHAPTER && state.chapterId) {
			params.set('chapter', state.chapterId);
		}

		const query = params.toString();
		const newUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
		const anchor = window.location.hash;
		const keepAnchor = !window.location.search || window.location.search === '?' + query;
		window.history.replaceState(null, '', newUrl + (keepAnchor ? anchor : ''));
	}

	function updatePageTitle(state, comics) {
		const comic = comics.map.get(state.comicId);
		if (!comic) {
			document.title = 'Comic Reader - Wolno';
			return;
		}

		if (state.displayMode === DISPLAY_MODES.CHAPTER) {
			const chapter = comic.chapters.find(ch => ch.id === state.chapterId);
			document.title = chapter
				? `${chapter.title} - ${comic.title} | Wolno`
				: `${comic.title} | Wolno`;
		} else {
			document.title = `${comic.title} - All Pages | Wolno`;
		}
	}

	function preloadChapterImages(comic, chapter, languageCode) {
		const pages = (chapter.pages?.[languageCode] || []).slice().sort((a, b) => a - b);
		pages.forEach(pageNumber => {
			const link = document.createElement('link');
			link.rel = 'prefetch';
			link.as = 'image';
			link.href = buildPageSource(comic, chapter, languageCode, pageNumber);
			document.head.appendChild(link);
		});
	}

	function createScrollToTopButton() {
		const btn = document.createElement('button');
		btn.className = 'aero-button scroll-to-top-btn';
		btn.type = 'button';
		btn.setAttribute('aria-label', 'Scroll to top');
		btn.innerHTML = '&#10094;'; // chevron, will be rotated via CSS
		btn.addEventListener('click', () => {
			window.scrollTo({ top: 0, behavior: 'smooth' });
		});
		document.body.appendChild(btn);

		window.addEventListener('scroll', () => {
			if (window.scrollY > 400) {
				btn.classList.add('visible');
			} else {
				btn.classList.remove('visible');
			}
		}, { passive: true });
	}
})();
