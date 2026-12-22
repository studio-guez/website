import { bindControls } from './controls';
import { createLogo } from './logo';
import { createSlideshow } from './slideshow';

const root = document.querySelector('.slideshow');

if (root) {
    const logo = createLogo(document.querySelector('header .logo'));
    const slideshow = createSlideshow(root, {
        caption: document.querySelector('.caption'),
    });

    if (slideshow) {
        root.addEventListener('slideshow:transition', () => logo?.spin());

        bindControls(slideshow, {
            prevButton: document.querySelector('.prev-btn'),
            nextButton: document.querySelector('.next-btn'),
        });
    }
}
