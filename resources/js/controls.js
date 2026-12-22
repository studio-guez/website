/** Minimum horizontal travel (px) for a touch to count as a swipe. */
const SWIPE_DISTANCE = 50;

/**
 * Pointer, touch, keyboard and button navigation for the slideshow.
 *
 * @param {{ next: () => void, prev: () => void }} slideshow
 * @param {{ prevButton?: HTMLElement|null, nextButton?: HTMLElement|null, isActive?: () => boolean }} [options]
 *   isActive: whether the slideshow currently responds (e.g. not behind the À propos overlay)
 */
export function bindControls(slideshow, { prevButton = null, nextButton = null, isActive = () => true } = {}) {
    // Click anywhere: left half = previous, right half = next.
    document.addEventListener('click', (event) => {
        if (!isActive() || event.target.closest('a, button')) return;

        if (event.clientX < window.innerWidth / 2) {
            slideshow.prev();
        } else {
            slideshow.next();
        }
    });

    // Swipe left to advance, right to go back, like a photo gallery.
    let touchStart = null;

    document.addEventListener('touchstart', (event) => {
        touchStart = isActive() && event.touches.length === 1
            ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
            : null;
    }, { passive: true });

    document.addEventListener('touchend', (event) => {
        if (!touchStart) return;

        const touch = event.changedTouches[0];
        const dx = touch.clientX - touchStart.x;
        const dy = touch.clientY - touchStart.y;
        touchStart = null;

        // Short or mostly vertical gestures stay taps (handled as clicks above).
        if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy)) return;

        // Don't let the browser turn the end of the swipe into a click.
        event.preventDefault();

        if (dx < 0) {
            slideshow.next();
        } else {
            slideshow.prev();
        }
    }, { passive: false });

    document.addEventListener('keydown', (event) => {
        if (!isActive()) return;

        if (event.key === 'ArrowLeft') {
            slideshow.prev();
        } else if (event.key === 'ArrowRight') {
            slideshow.next();
        }
    });

    prevButton?.addEventListener('click', () => slideshow.prev());
    nextButton?.addEventListener('click', () => slideshow.next());
}
