import { createAbout } from './about';
import { bindControls } from './controls';
import { createCursor } from './cursor';
import { playIntro } from './intro';
import { BRUSH_FRAME, createLogo, GEOMETRIC_FRAME } from './logo';
import { createSlideshow } from './slideshow';
import { applyTone, measureTone } from './tone';

const root = document.querySelector('.slideshow');
const isAboutOpen = () => document.documentElement.classList.contains('is-about-open');
const isIntroPlaying = () => document.documentElement.classList.contains('has-intro');

if (root) {
    const logo = createLogo(document.querySelector('header .logo'));
    const slideshow = createSlideshow(root, {
        caption: document.querySelector('.caption'),
    });
    const slides = root.querySelectorAll('.slide');
    const navigates = () => !isAboutOpen() && !isIntroPlaying();

    // Logo, caption, controls: white over dark images, black over light ones.
    let tone = null;
    let toneRequest = 0;
    const cursor = createCursor({
        isActive: () => slideshow !== null && navigates(),
        toneAt: (rect) => tone?.at(rect) ?? 'dark',
    });
    const updateTone = async (slide) => {
        const request = ++toneRequest;
        const measured = await measureTone(slide);
        if (request === toneRequest) {
            tone = measured;
            applyTone(tone, document.querySelectorAll('[data-tone]'));
            cursor?.refresh();
        }
    };

    // Big logo at the bottom of À propos: geometric on desktop, brush below
    // (as in the Figma). Keep the breakpoint in sync with resources/css/site.css.
    const compact = window.matchMedia('(max-width: 56.99rem)');
    const aboutFrame = () => (compact.matches ? BRUSH_FRAME : GEOMETRIC_FRAME);
    const aboutLogo = createLogo(document.querySelector('.about__logo'), { frame: aboutFrame(), align: [0, 1] });
    compact.addEventListener('change', () => aboutLogo?.rest(aboutFrame()));

    createAbout({
        overlay: document.querySelector('.about'),
        toggle: document.querySelector('.about-toggle'),
        main: document.querySelector('main'),
        onOpen() {
            slideshow?.pause();
            aboutLogo?.spin();
            cursor?.refresh();
        },
        onClose() {
            slideshow?.resume();
            cursor?.refresh();
        },
    });

    if (slideshow) {
        updateTone(slides[slideshow.index]);

        root.addEventListener('slideshow:transition', (event) => {
            logo?.spin();
            updateTone(event.detail.slide);
        });

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => updateTone(slides[slideshow.index]), 200);
        });

        bindControls(slideshow, {
            prevButton: document.querySelector('.prev-btn'),
            nextButton: document.querySelector('.next-btn'),
            isActive: navigates,
        });

        // The slideshow waits behind the overlay (including when landing on
        // /a-propos) and behind the arrival intro.
        slideshow.pause();
        playIntro({
            intro: document.querySelector('.intro'),
            headerLogo: logo?.element,
        }).then(() => {
            if (!isAboutOpen()) slideshow.resume();
            cursor?.refresh();
        });
    }
}
