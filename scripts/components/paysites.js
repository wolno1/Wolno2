const paysiteRoot = new URL('../../', document.currentScript.src);
// Paysites data configuration
const paysitesData = [
//    {
//        name: 'patreon',
//        url: 'https://www.patreon.com/c/wolno/membership',
//        ariaLabel: 'Support on Patreon',
//        class: 'patreon-btn'
//    },
    {
        name: 'kofi',
        url: 'https://ko-fi.com/WolnoArt',
        ariaLabel: 'Buy me a coffee on Ko-fi',
        class: 'kofi-btn'
    }
];

// SVG content embedded for each paysite platform - All normalized to 24x24 viewBox
function getPaysiteSvgContent(platform) {
    const svgs = {
        patreon: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M4.235 0v23.094H0V0h4.235zm11.178 0c4.779 0 8.588 3.871 8.588 8.648s-3.809 8.648-8.588 8.648-8.588-3.871-8.588-8.648S10.634 0 15.413 0z" fill="currentColor"/>
        </svg>`,
        
        kofi: `<img src="${new URL('assets/images/site/stamps/buttons/socials/ko-fi.gif', paysiteRoot)}" width="88" height="31" alt="">`
    };
    
    return svgs[platform] || `<div class="svg-placeholder">${platform.charAt(0).toUpperCase()}</div>`;
}

// Create paysite button
function createPaysiteButton(paysite) {
    const svgContent = getPaysiteSvgContent(paysite.name);
    
    return `
        <a href="${paysite.url}" 
           target="_blank" 
           rel="noopener noreferrer" 
           class="paysite-btn ${paysite.class}" 
           aria-label="${paysite.ariaLabel}">
            ${svgContent}
        </a>
    `;
}

// Create complete paysites HTML structure
function createPaysites() {
    const buttonsHtml = paysitesData.map(paysite => createPaysiteButton(paysite)).join('');
    
    return `
        <!-- Floating Paysite Buttons -->
        <div class="paysite-buttons">
            ${buttonsHtml}
        </div>
    `;
}

// Insert paysites into the page
function insertPaysites() {
    const paysitesHTML = createPaysites();
    
    // Try to find existing paysites container or insert at end of body
    let container = document.querySelector('.paysite-buttons');
    
    if (container) {
        // Replace existing paysites
        container.outerHTML = paysitesHTML;
    } else {
        // Insert at end of body
        document.body.insertAdjacentHTML('beforeend', paysitesHTML);
    }
}

// Make insertPaysites available globally
window.insertPaysites = insertPaysites;

// Auto-initialize if not called manually (fallback for direct script loading)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        // Only auto-initialize if not loaded via component system
        if (!document.querySelector('[data-component="paysites"]')) {
            insertPaysites();
        }
    });
} else {
    // Only auto-initialize if not loaded via component system
    if (!document.querySelector('[data-component="paysites"]')) {
        insertPaysites();
    }
}
