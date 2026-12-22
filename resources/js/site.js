import { bindControls } from './controls';
import { createLogo } from './logo';
import { createSlideshow } from './slideshow';
import { applyTone, measureTone } from './tone';

const root = document.querySelector('.slideshow');

if (root) {
    const logo = createLogo(document.querySelector('header .logo'));
    const slideshow = createSlideshow(root, {
        caption: document.querySelector('.caption'),
    });

    if (slideshow) {
        const slides = root.querySelectorAll('.slide');

        // Logo, caption, controls: white over dark images, black over light ones.
        let toneRequest = 0;
        const updateTone = async (slide) => {
            const request = ++toneRequest;
            const tone = await measureTone(slide);
            if (request === toneRequest) {
                applyTone(tone, document.querySelectorAll('[data-tone]'));
            }
        };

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
        });
    }
}
