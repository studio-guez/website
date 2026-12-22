import gsap from 'gsap';
import { createLogo } from './logo';

/** How long the logo stays on screen before the first photo (client brief). */
const DISPLAY_TIME = 2000;

/** Longest wait for the logo animation to load before starting the clock. */
const LOAD_WAIT = 1500;

/** Must match the inline script in resources/views/partials/_site.antlers.html. */
const STORAGE_KEY = 'sg:intro';

/**
 * Arrival intro: the logo in black on white for two seconds, then it moves
 * into the header while the first photo appears. Whether it plays (once per
 * visit, never on /a-propos) is decided before the first paint by the inline
 * script that sets html.has-intro.
 *
 * Any click, tap or key press skips it.
 *
 * @param {{ intro: HTMLElement|null, headerLogo: HTMLElement|null }} elements
 * @returns {Promise<void>} resolves once the slideshow is uncovered
 */
export function playIntro({ intro, headerLogo }) {
    const root = document.documentElement;

    if (!intro || !root.classList.contains('has-intro')) {
        intro?.remove();
        return Promise.resolve();
    }

    try {
        sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
        // Storage disabled: the intro will just play again next time.
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const logo = createLogo(intro.querySelector('.intro__logo'));
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    return new Promise((resolve) => {
        let finished = false;

        const skip = (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
            finish();
        };
        const events = ['click', 'keydown', 'touchend'];
        events.forEach((type) => window.addEventListener(type, skip, { capture: true }));

        function finish() {
            if (finished) return;
            finished = true;
            events.forEach((type) => window.removeEventListener(type, skip, { capture: true }));
            leave().then(resolve);
        }

        Promise.race([logo.ready, wait(LOAD_WAIT)])
            .then(() => {
                if (!reducedMotion) logo.spin();
                return wait(DISPLAY_TIME);
            })
            .then(finish);
    });

    /** Moves the logo onto the header logo while the white fades away. */
    function leave() {
        const timeline = gsap.timeline();
        const from = logo.element.getBoundingClientRect();
        const to = headerLogo?.getBoundingClientRect();

        if (!reducedMotion && to?.width) {
            timeline.to(logo.element, {
                x: to.left - from.left,
                y: to.top - from.top,
                scale: to.width / from.width,
                transformOrigin: '0 0',
                duration: 1,
                ease: 'expo.inOut',
            }, 0);
            timeline.to(logo.element, { opacity: 0, duration: 0.3 }, 0.75);
        }

        timeline.to(intro, {
            backgroundColor: 'rgb(255 255 255 / 0)',
            duration: reducedMotion ? 0.4 : 0.8,
            ease: 'power2.inOut',
        }, reducedMotion ? 0 : 0.2);

        // Brings the header logo back (it crossfades with the moving one).
        timeline.call(() => root.classList.remove('has-intro'), [], reducedMotion ? 0 : 0.75);

        return timeline.then(() => intro.remove());
    }
}
