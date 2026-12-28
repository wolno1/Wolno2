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
        ['FAQs', 'pages/faqs']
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
        if ((path.split('/').pop() || 'index') === activePage) {
            link.setAttribute('aria-current', 'page');
        }
        navigation.append(link);
    }
    const session = document.createElement('div');
    session.className = 'nav-session';
    session.innerHTML = `
        <a class="nav-login">Log in</a>
        <div class="signed-in" hidden>
            <a class="account-summary">
                <img class="avatar" alt="">
                <strong></strong>
            </a>
            <a class="nav-favorites" aria-label="My favorites" title="My favorites">♥</a>
            <details class="notifications">
                <summary>Notifications <span></span></summary>
                <div class="notification-list"></div>
            </details>
            <button type="button" class="aero-button logout">Log out</button>
        </div>`;
    session.querySelector('.nav-login').href = new URL(local ? 'pages/auth/login.html' : 'pages/auth/login', root);
    session.querySelector('.account-summary').href = new URL(local ? 'pages/auth/profile.html' : 'pages/auth/profile', root);
    const favorites = session.querySelector('.nav-favorites');
    favorites.href = new URL(local ? 'pages/favorites.html' : 'pages/favorites', root);
    if (page === 'favorites') favorites.setAttribute('aria-current', 'page');
    navigation.append(session);
    document.querySelector('[data-component="navigation"]').replaceChildren(header, navigation);
})();
