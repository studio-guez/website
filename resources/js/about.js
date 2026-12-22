/**
 * Opens and closes the À propos overlay without loading /a-propos: every
 * slideshow page already carries it (resources/views/partials/_about). The
 * address bar and title follow, so the open overlay can be shared, reloaded
 * and closed with the browser's back button.
 *
 * @param {{
 *   overlay: HTMLElement|null,
 *   toggle: HTMLAnchorElement|null,
 *   main: HTMLElement|null,
 *   onOpen?: () => void,
 *   onClose?: () => void,
 * }} elements
 */
export function createAbout({ overlay, toggle, main, onOpen = () => {}, onClose = () => {} }) {
    if (!overlay || !toggle) {
        return null;
    }

    const root = document.documentElement;
    const heading = overlay.querySelector('[tabindex="-1"]');
    const aboutPath = new URL(overlay.dataset.url, location.href).pathname;
    const homePath = new URL(overlay.dataset.homeUrl, location.href).pathname;
    const isOpen = () => root.classList.contains('is-about-open');

    function render(open, { moveFocus = true } = {}) {
        if (open === isOpen()) return;

        root.classList.toggle('is-about-open', open);
        if (main) main.inert = open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('href', open ? homePath : aboutPath);
        document.title = open ? overlay.dataset.title : overlay.dataset.homeTitle;

        if (open) {
            overlay.scrollTop = 0;
            onOpen();
            if (moveFocus) heading?.focus({ preventScroll: true });
        } else {
            onClose();
            if (moveFocus) toggle.focus({ preventScroll: true });
        }
    }

    function open() {
        history.pushState({ about: true }, '', aboutPath);
        render(true);
    }

    function close() {
        // Opened from this page: step back so "back" doesn't reopen it.
        if (history.state?.about) {
            history.back();
        } else {
            history.pushState({ about: false }, '', homePath);
            render(false);
        }
    }

    toggle.addEventListener('click', (event) => {
        // Let modified clicks open the page in a new tab or window.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

        event.preventDefault();
        if (isOpen()) {
            close();
        } else {
            open();
        }
    });

    window.addEventListener('popstate', () => render(location.pathname === aboutPath));

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && isOpen()) close();
    });

    return { isOpen, open, close };
}
