import gsap from 'gsap';

/**
 * Desktop only (fine pointer that can hover): over the slideshow, the mouse
 * pointer becomes a round arrow showing where a click goes — left half to the
 * previous image, right half to the next one. Like the rest of the chrome it
 * is white over dark images and black over light ones.
 *
 * @param {{
 *   isActive: () => boolean,
 *   toneAt: (rect: DOMRect) => 'light'|'dark',
 * }} options isActive: whether clicks currently navigate the slideshow
 */
export function createCursor({ isActive, toneAt }) {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
        return null;
    }

    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // GSAP moves the outer element; the circle inside scales and fades with CSS
    // (GSAP would otherwise fold the CSS scale into its own transform).
    const cursor = document.createElement('div');
    cursor.className = 'cursor';
    cursor.dataset.tone = 'dark';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<div class="cursor__circle"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M0 8h16M10 2l6 6-6 6"/></svg></div>';
    document.body.append(cursor);

    const follow = reducedMotion ? 0 : 0.2;
    const moveX = gsap.quickTo(cursor, 'x', { duration: follow, ease: 'power3' });
    const moveY = gsap.quickTo(cursor, 'y', { duration: follow, ease: 'power3' });

    let pointer = null;
    let frame = 0;

    function render() {
        frame = 0;
        const show = pointer !== null && isActive() && !pointer.target.closest?.('a, button, .about');

        cursor.classList.toggle('is-visible', show);
        root.classList.toggle('has-arrow-cursor', show);

        if (show) {
            cursor.classList.toggle('is-previous', pointer.x < window.innerWidth / 2);
            cursor.dataset.tone = toneAt(cursor.firstElementChild.getBoundingClientRect());
        }
    }

    const scheduleRender = () => {
        frame ||= requestAnimationFrame(render);
    };

    document.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;

        // Appear where the mouse is rather than gliding in from a corner.
        if (pointer === null) gsap.set(cursor, { x: event.clientX, y: event.clientY });
        moveX(event.clientX);
        moveY(event.clientY);

        pointer = { x: event.clientX, target: event.target };
        scheduleRender();
    });

    root.addEventListener('pointerleave', () => {
        pointer = null;
        scheduleRender();
    });

    document.addEventListener('pointerdown', () => cursor.classList.add('is-pressed'));
    document.addEventListener('pointerup', () => cursor.classList.remove('is-pressed'));

    return {
        /** Re-evaluates visibility and tone (slide changed, overlay toggled…). */
        refresh: scheduleRender,
    };
}
