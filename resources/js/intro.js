import gsap from 'gsap';
import { createLogo } from './logo';

/** Short beat between the end of the logo's loop and the transition. */
const SETTLE_TIME = 150;

/** How long the still logo shows when motion is reduced (no loop). */
const REDUCED_MOTION_TIME = 1000;

/** Longest wait for the logo animation to load before starting the clock. */
const LOAD_WAIT = 1500;

/** Longest extra wait for the header logo's colour before leaving. */
const TONE_WAIT = 1000;

/**
 * Intro on every page load (/a-propos included): the logo plays its loop and,
 * as soon as it stops, moves into the header while the page appears. html.has-intro is set
 * before the first paint by the inline script in
 * resources/views/partials/_site.antlers.html (so never without JavaScript).
 *
 * Its colours match the header logo over the first image — black on white,
 * or white on black — so the logo doesn't change colour when it lands. The
 * server picks them (App\Slideshow\LogoTone); the browser's own measurement
 * (`tone`) corrects them while the logo spins if it disagrees.
 *
 * Any click, tap or key press skips it.
 *
 * @param {{
 *   intro: HTMLElement|null,
 *   headerLogo: { element: HTMLElement, rest: (frame: number) => void }|null,
 *   tone?: Promise<'light'|'dark'>,
 * }} elements headerLogo: the header logo (resources/js/logo.js) the intro hands over to;
 *   tone: what lies under the header logo on the first slide
 * @returns {Promise<void>} resolves once the slideshow is uncovered
 */
export function playIntro({ intro, headerLogo, tone = Promise.resolve(null) }) {
    const root = document.documentElement;

    if (!intro || !root.classList.contains('has-intro')) {
        intro?.remove();
        return Promise.resolve();
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A different letterform on every load; the header logo carries on from it.
    const logo = createLogo(intro.querySelector('.intro__logo'), { frame: 'random' });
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

        tone.then((measured) => {
            if (!finished && measured && measured !== currentTone()) {
                useTone(measured);
            }
        });

        Promise.race([logo.ready, wait(LOAD_WAIT)])
            .then(() => (reducedMotion ? wait(REDUCED_MOTION_TIME) : logo.spin()))
            .then(() => wait(SETTLE_TIME))
            .then(() => Promise.race([tone, wait(TONE_WAIT)]))
            .then(finish);
    });

    /** 'dark' when the intro is white on black. */
    function currentTone() {
        return isDark(getComputedStyle(intro).backgroundColor) ? 'dark' : 'light';
    }

    function useTone(value) {
        const dark = value === 'dark';
        gsap.to(intro, { backgroundColor: dark ? '#000' : '#fff', duration: 0.4 });
        logo.element.style.filter = dark ? 'brightness(0) invert(1)' : 'none';
    }

    /**
     * Moves the logo onto the header logo while the background fades away,
     * then hands over without a gap: the header logo appears (same frame)
     * right under the arrived logo, which only then fades out.
     */
    function leave() {
        const timeline = gsap.timeline();
        const from = logo.element.getBoundingClientRect();
        const to = headerLogo?.element.getBoundingClientRect();
        const flies = !reducedMotion && to?.width > 0;
        const arrival = flies ? 1 : 0.2;

        if (flies) {
            timeline.to(logo.element, {
                x: to.left - from.left,
                y: to.top - from.top,
                scale: to.width / from.width,
                transformOrigin: '0 0',
                duration: 1,
                ease: 'expo.inOut',
            }, 0);
        }

        timeline.to(intro, {
            backgroundColor: currentTone() === 'dark' ? 'rgb(0 0 0 / 0)' : 'rgb(255 255 255 / 0)',
            duration: reducedMotion ? 0.4 : 0.8,
            overwrite: 'auto',
            ease: 'power2.inOut',
        }, reducedMotion ? 0 : 0.2);

        timeline.call(() => {
            headerLogo?.rest(logo.frame);
            // Shown right away (inline style beats .has-intro), under the arrived logo.
            if (headerLogo) gsap.set(headerLogo.element, { opacity: 1 });
        }, [], arrival);
        timeline.to(logo.element, { opacity: 0, duration: 0.25, ease: 'none' }, arrival);

        return timeline.then(() => {
            root.classList.remove('has-intro');
            intro.remove();
            if (headerLogo) gsap.set(headerLogo.element, { clearProps: 'opacity' });
        });
    }
}

function isDark(color) {
    const [r, g, b] = color.match(/\d+(\.\d+)?/g).map(Number);

    return 0.299 * r + 0.587 * g + 0.114 * b < 128;
}
