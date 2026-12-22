import { createAbout } from './about';
import { bindControls } from './controls';
import { createCursor } from './cursor';
import { playIntro } from './intro';
import { createLogo } from './logo';
import { createSlideshow } from './slideshow';
import { applyTone, measureTone } from './tone';

const root = document.querySelector('.slideshow');
const isAboutOpen = () => document.documentElement.classList.contains('is-about-open');
const isIntroPlaying = () => document.documentElement.classList.contains('has-intro');

if (root) {
    // Starts on the brush logo, then stops one letterform further at every slide.
    const logo = createLogo(document.querySelector('header .logo'), { step: 1 });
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

    // Big logo at the bottom of À propos: every opening plays one loop and
    // stops on a different, random letterform.
    const aboutLogo = createLogo(document.querySelector('.about__logo'), { frame: 'random', step: 'random', align: [0.5, 1] });

    createAbout({
        overlay: document.querySelector('.about'),
        toggle: document.querySelector('.about-toggle'),
        main: document.querySelector('main'),
        // The slideshow keeps playing behind the overlay; only its controls
        // stop responding while it is open.
        onOpen() {
            aboutLogo?.spin();
            cursor?.refresh();
        },
        onClose() {
            cursor?.refresh();
        },
    });

    if (slideshow) {
        // What lies under the header logo on the first slide (the intro matches it).
        const firstTone = updateTone(slides[slideshow.index])
            .then(() => (isAboutOpen() ? 'light' : logo?.element.dataset.tone ?? null));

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

        // Autoplay starts once the intro is over.
        slideshow.pause();
        playIntro({
            intro: document.querySelector('.intro'),
            headerLogo: logo,
            tone: firstTone,
        }).then(() => {
            slideshow.resume();
            cursor?.refresh();
        });
    }
}
