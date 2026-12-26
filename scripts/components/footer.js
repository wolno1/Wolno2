const socialLinks = [
    {
        name: 'X (Twitter)',
        url: 'https://x.com/WolnoArt'
    },
    {
        name: 'Instagram',
        url: 'https://www.instagram.com/WolnoArt'
    },
    {
        name: 'Bluesky',
        url: 'https://bsky.app/profile/did:plc:5wrgei5ivhztbc5xzjjqramm'
    },
    {
        name: 'DeviantArt',
        url: 'https://www.deviantart.com/WolnoArt'
    },
    {
        name: 'Newgrounds',
        url: 'https://wolnoart.newgrounds.com'
    },
    {
        name: 'Discord Server',
        url: 'https://discord.com/invite/9RR3SwenqV'
    }
];

const socialPanel = document.querySelector('[data-component="social-links"]');
const footerPanel = document.querySelector('[data-component="footer"]');
const footer = document.createElement('footer');
footer.className = 'site-footer';
footer.innerHTML = '<span>Made by Wolno</span><a href="#home">Back to top ↑</a>';

const links = socialPanel || document.createElement('nav');
links.setAttribute('aria-label', 'Social media links');
for (const social of socialLinks) {
    const link = document.createElement('a');
    link.href = social.url;
    link.textContent = social.name + ' ↗';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    links.append(link);
}
if (!socialPanel) footer.insertBefore(links, footer.lastElementChild);
footerPanel.replaceChildren(footer);