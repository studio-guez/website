/**
 * Pointer, keyboard and button navigation for the slideshow.
 *
 * @param {{ next: () => void, prev: () => void }} slideshow
 * @param {{ prevButton?: HTMLElement|null, nextButton?: HTMLElement|null }} [elements]
 */
export function bindControls(slideshow, { prevButton = null, nextButton = null } = {}) {
    // Click anywhere: left half = previous, right half = next.
    document.addEventListener('click', (event) => {
        if (event.target.closest('a, button')) return;

        if (event.clientX < window.innerWidth / 2) {
            slideshow.prev();
        } else {
            slideshow.next();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowLeft') {
            slideshow.prev();
        } else if (event.key === 'ArrowRight') {
            slideshow.next();
        }
    });

    prevButton?.addEventListener('click', () => slideshow.prev());
    nextButton?.addEventListener('click', () => slideshow.next());
}
