const socialLinks = [
    {
        name: 'X (Twitter)',
        button: '1twitter.png',
        url: 'https://x.com/WolnoArt'
    },
    {
        name: 'Instagram',
        button: 'Instagram.png',
        url: 'https://www.instagram.com/WolnoArt'
    },
    {
        name: 'Bluesky',
        button: 'bluesky.png',
        url: 'https://bsky.app/profile/did:plc:5wrgei5ivhztbc5xzjjqramm'
    },
    {
        name: 'DeviantArt',
        button: '1da.gif',
        url: 'https://www.deviantart.com/WolnoArt'
    },
    {
        name: 'Newgrounds',
        button: 'newgrounds.gif',
        url: 'https://wolnoart.newgrounds.com'
    },
    {
        name: 'Discord Server',
        button: 'discord2.gif',
        url: 'https://discord.com/invite/9RR3SwenqV'
    }
];

const socialPanel = document.querySelector('[data-component="social-links"]');
const root = new URL('../../', document.currentScript.src);
if (socialPanel) {
    socialLinks.push({ name: 'Ko-fi', url: 'https://ko-fi.com/WolnoArt', button: 'ko-fi.gif' });
}
const footerPanel = document.querySelector('[data-component="footer"]');
const footer = document.createElement('footer');
footer.className = 'site-footer';
footer.innerHTML = '<span>Made by Wolno</span><a href="#home">Back to top ↑</a>';

const links = socialPanel || document.createElement('nav');
links.setAttribute('aria-label', 'Social media links');
for (const social of socialLinks) {
    const link = document.createElement('a');
    link.href = new URL(social.url, root);
    if (link.origin !== root.origin) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
    }
    const image = document.createElement('img');
    image.src = new URL('assets/images/site/stamps/buttons/socials/' + social.button, root);
    image.alt = social.name;
    image.width = 88;
    image.height = 31;
    link.append(image);
    links.append(link);
}
if (!socialPanel) footer.insertBefore(links, footer.lastElementChild);
footerPanel.replaceChildren(footer);
