(function () {
    const root = new URL('../../', document.currentScript.src);
    const local = location.protocol === 'file:';
    const missing = document.querySelector('.missing-page');
    const page = location.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
    const home = page === 'index' && !missing;
    const activePage = missing ? null : page === 'reader' || location.pathname.includes('/wiki/comics/') ? 'comics' :
        location.pathname.includes('/wiki/characters/') ? 'characters' : page;
    const items = [
        ['Home', ''],
        ['Comics', 'pages/comics'],
        ['Characters', 'pages/characters'],
        ['Portfolio', 'pages/portfolio'],
        ['Notebook', 'pages/notebook'],
        ['About Me', 'pages/about'],
        ['FAQs', 'pages/faqs'],
        ['Account', 'pages/auth/profile']
    ];

    if (!local && !missing && location.pathname.endsWith('.html')) {
        const url = new URL(location.href);
        url.pathname = home ? root.pathname : url.pathname.slice(0, -5);
        history.replaceState(history.state, '', url);
    }

    // Browsers opening local files need the extension that GitHub Pages resolves automatically.
    if (local) {
        for (const link of document.querySelectorAll('a[href]')) {
            if (link.protocol !== 'file:') continue;
            if (link.pathname === root.pathname) {
                link.href = new URL('index.html', root);
            } else if (!link.pathname.endsWith('/') && !/\.[^/]+$/.test(link.pathname)) {
                link.pathname += '.html';
            }
        }
    }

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
    if (!home) brand.href = new URL(local ? 'index.html' : '', root);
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
        link.href = new URL(local ? (path || 'index') + '.html' : path, root);
        link.textContent = label;
        if ((path.split('/').pop() || 'index') === activePage ||
            (path === 'pages/auth/profile' && location.pathname.includes('/pages/auth/'))) {
            link.setAttribute('aria-current', 'page');
        }
        navigation.append(link);
    }
    document.querySelector('[data-component="navigation"]').replaceChildren(header, navigation);
})();
