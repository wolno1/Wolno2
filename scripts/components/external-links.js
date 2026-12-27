'use strict';

(function () {
    const notice = document.createElement('dialog');
    notice.className = 'window external-notice';
    notice.setAttribute('aria-labelledby', 'external-title');
    notice.setAttribute('aria-describedby', 'external-description');
    notice.innerHTML = `
        <h2 class="window-head" id="external-title">You're leaving wolno.art</h2>
        <div class="window-body">
            <p id="external-description">This link opens in a new tab. I don't control what gets posted on that site.</p>
            <p class="external-destination"></p>
            <p class="external-warning" hidden>This artist's profile may contain NSFW content.</p>
            <div class="external-actions">
                <button class="aero-button" type="button" autofocus>Cancel</button>
                <a class="cta" target="_blank" rel="noopener noreferrer">Continue ↗</a>
            </div>
        </div>`;
    document.body.append(notice);

    const destination = notice.querySelector('.external-destination');
    const warning = notice.querySelector('.external-warning');
    const proceed = notice.querySelector('a');
    notice.querySelector('button').addEventListener('click', () => notice.close());
    proceed.addEventListener('click', () => notice.close());
    notice.addEventListener('keydown', event => event.stopPropagation());
    notice.addEventListener('click', event => {
        if (event.target === notice) notice.close();
    });

    function confirmExternalLink(event) {
        if (event.type === 'auxclick' && event.button !== 1) return;
        const link = event.target.closest('a[href]');
        if (!link || notice.contains(link)) return;
        const url = new URL(link.href);
        if (!['http:', 'https:'].includes(url.protocol) || url.origin === location.origin) return;
        if (url.hostname === 'wolno.art' || url.hostname === 'www.wolno.art') return;

        event.preventDefault();
        destination.textContent = url.href;
        warning.hidden = !link.hasAttribute('data-nsfw');
        proceed.href = url.href;
        notice.showModal();
    }

    // Credits and social links can be inserted after the page loads.
    document.addEventListener('click', confirmExternalLink);
    document.addEventListener('auxclick', confirmExternalLink);
})();
