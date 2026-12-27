(function () {
    const root = new URL('../../', document.currentScript.src);
    const page = location.pathname.split('/').pop() || 'index.html';
    const home = page === 'index.html';
    const activePage = page === 'reader.html' || location.pathname.includes('/wiki/comics/') ? 'comics.html' :
        location.pathname.includes('/wiki/characters/') ? 'characters.html' : page;
    const items = [
        ['Home', 'index.html'],
        ['Comics', 'pages/comics.html'],
        ['Characters', 'pages/characters.html'],
        ['Portfolio', 'pages/portfolio.html'],
        ['Notebook', 'pages/notebook.html'],
        ['About Me', 'pages/about.html'],
        ['FAQs', 'pages/faqs.html']
    ];

    const header = document.createElement('header');
    header.id = 'home';
    header.className = home ? 'site-top' : 'site-top compact';
    const banner = document.createElement('img');
    banner.className = 'banner-art';
    banner.src = new URL('assets/images/portfolio/2026/2026-05-05.png', root);
    banner.alt = home ? 'Inu at the jacaranda tree' : '';
    const brand = document.createElement(home ? 'h1' : 'a');
    brand.className = 'wordmark';
    brand.innerHTML = 'wolno<span>.art</span>';
    if (!home) brand.href = root;
    const title = document.createElement('div');
    title.append(brand);
    if (home) {
        const tagline = document.createElement('p');
        tagline.className = 'tagline';
        tagline.textContent = '★ Art, Games & Comics ★';
        title.append(tagline);
    }
    header.append(banner, title);

    const navigation = document.createElement('nav');
    navigation.className = 'site-navigation';
    navigation.setAttribute('aria-label', 'Main navigation');
    for (const [label, path] of items) {
        const link = document.createElement('a');
        link.href = new URL(path, root);
        link.textContent = label;
        if (path.split('/').pop() === activePage) link.setAttribute('aria-current', 'page');
        navigation.append(link);
    }
    document.querySelector('[data-component="navigation"]').replaceChildren(header, navigation);
})();
