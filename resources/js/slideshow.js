import gsap from 'gsap';

const DISPLAY_DURATION = 5;
const SLIDE_DURATION = 1.5;
const PARALLAX_AMOUNT = 0.8;
const ZOOM_START = 1.2;
const ZOOM_END = 1;
const MAX_QUEUE = 10;

/**
 * GSAP slideshow engine for the `.slide` figures rendered by
 * resources/views/partials/_slideshow.antlers.html.
 *
 * Input handling (click, keyboard, buttons) lives in controls.js. The engine
 * dispatches events on its root element so other modules can react:
 * - `slideshow:transition` { from, to, direction, duration, slide } when a slide starts moving in;
 * - `slideshow:change` { index } once it is in place.
 *
 * @param {HTMLElement} root `.slideshow` element
 * @param {{ caption?: HTMLElement|null, loadingBar?: HTMLElement|null }} [elements]
 */
export function createSlideshow(root, { caption = null, loadingBar = null } = {}) {
    const slides = [...root.querySelectorAll('.slide')];
    const total = slides.length;

    if (total === 0) {
        return null;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const queue = [];
    let currentIndex = 0;
    let isAnimating = false;
    let isPaused = false;
    let autoAdvanceTimer = null;

    function showCaption(slide) {
        if (caption) {
            caption.textContent = slide.querySelector('figcaption')?.textContent ?? '';
        }
    }

    function startLoadingBar() {
        if (!loadingBar) return;
        gsap.set(loadingBar, { height: '0%', y: 0 });
        gsap.to(loadingBar, { height: '100%', duration: DISPLAY_DURATION, ease: 'none' });
    }

    function cancelAutoAdvance() {
        autoAdvanceTimer?.kill();
        autoAdvanceTimer = null;
    }

    function scheduleAutoAdvance() {
        cancelAutoAdvance();
        if (isPaused || reducedMotion.matches || total < 2) return;
        autoAdvanceTimer = gsap.delayedCall(DISPLAY_DURATION, next);
    }

    /**
     * @param {number} targetIndex
     * @param {1|-1} direction side the new slide enters from: 1 = right (next), -1 = left (previous)
     */
    function enqueue(targetIndex, direction) {
        if (queue.length >= MAX_QUEUE) return;
        queue.push({ targetIndex, direction });
        cancelAutoAdvance();
        processQueue();
    }

    function processQueue() {
        if (isAnimating || queue.length === 0) return;

        const { targetIndex, direction } = queue.shift();
        if (targetIndex === currentIndex) {
            processQueue();
            return;
        }

        isAnimating = true;
        if (loadingBar) gsap.killTweensOf(loadingBar);

        // Reset every slide: only the current one stays visible.
        slides.forEach((slide, i) => {
            gsap.killTweensOf(slide);
            gsap.killTweensOf(slide.querySelector('picture'));
            gsap.set(slide, i === currentIndex
                ? { visibility: 'visible', zIndex: 1, xPercent: 0 }
                : { visibility: 'hidden', zIndex: 0 });
        });

        const fromSlide = slides[currentIndex];
        const toSlide = slides[targetIndex];
        const fromPic = fromSlide.querySelector('picture');
        const toPic = toSlide.querySelector('picture');

        // The new slide is revealed from the edge it enters by: its leading
        // side when coming from the right (next), its trailing side otherwise.
        const clipFrom = direction === 1 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
        const clipTo = direction === 1 ? 'inset(0 0 0 0%)' : 'inset(0 0% 0 0)';

        gsap.set(toSlide, { visibility: 'visible', zIndex: 2, xPercent: direction * 100, clipPath: clipFrom });
        gsap.set(toPic, { scale: ZOOM_START });
        gsap.set(fromPic, { scale: ZOOM_END });

        root.dispatchEvent(new CustomEvent('slideshow:transition', {
            detail: { from: currentIndex, to: targetIndex, direction, duration: SLIDE_DURATION, slide: toSlide },
        }));

        const tl = gsap.timeline({
            onComplete() {
                gsap.set(fromSlide, { visibility: 'hidden', zIndex: 0 });
                fromSlide.setAttribute('aria-hidden', 'true');
                gsap.set(toSlide, { zIndex: 1, clipPath: 'none' });
                toSlide.setAttribute('aria-hidden', 'false');
                gsap.set(fromPic, { scale: ZOOM_END });
                currentIndex = targetIndex;
                isAnimating = false;

                root.dispatchEvent(new CustomEvent('slideshow:change', { detail: { index: currentIndex } }));

                if (queue.length > 0) {
                    processQueue();
                } else {
                    startLoadingBar();
                    scheduleAutoAdvance();
                }
            },
        });

        if (loadingBar) {
            tl.to(loadingBar, { y: '100vh', duration: SLIDE_DURATION * 0.8, ease: 'power2.out' }, 0);
            tl.set(loadingBar, { height: '0%', y: 0 }, SLIDE_DURATION * 0.8);
        }

        // New slide slides in with zoom out + clip-path reveal.
        tl.to(toSlide, { xPercent: 0, clipPath: clipTo, duration: SLIDE_DURATION, ease: 'expo.out' }, 0);
        tl.to(toPic, { scale: ZOOM_END, duration: SLIDE_DURATION, ease: 'expo.out' }, 0);

        // Old slide parallaxes out with zoom in.
        tl.to(fromSlide, { xPercent: -direction * PARALLAX_AMOUNT * 100, duration: SLIDE_DURATION, delay: SLIDE_DURATION * 0.1, ease: 'expo.out' }, 0);
        tl.to(fromPic, { scale: ZOOM_START, duration: SLIDE_DURATION, delay: SLIDE_DURATION * 0.1, ease: 'expo.in' }, 0);

        showCaption(toSlide);
    }

    function next() {
        enqueue((currentIndex + 1) % total, 1);
    }

    function prev() {
        enqueue((currentIndex - 1 + total) % total, -1);
    }

    function pause() {
        isPaused = true;
        cancelAutoAdvance();
        if (loadingBar) gsap.getTweensOf(loadingBar).forEach((tween) => tween.pause());
    }

    function resume() {
        isPaused = false;
        if (loadingBar) gsap.getTweensOf(loadingBar).forEach((tween) => tween.resume());
        if (!isAnimating) scheduleAutoAdvance();
    }

    // Slides after the first two are rendered with data-src/data-srcset so they
    // don't compete with the first image; load them once the page is ready.
    function activateDeferredImages() {
        root.querySelectorAll('[data-srcset]').forEach((el) => {
            el.setAttribute('srcset', el.dataset.srcset);
            el.removeAttribute('data-srcset');
        });
        root.querySelectorAll('[data-src]').forEach((el) => {
            el.setAttribute('src', el.dataset.src);
            el.removeAttribute('data-src');
        });
    }

    // Initial state.
    slides.forEach((slide, i) => {
        slide.setAttribute('role', 'group');
        slide.setAttribute('aria-roledescription', 'diapositive');
        slide.setAttribute('aria-label', `${i + 1} sur ${total}`);
        slide.setAttribute('aria-hidden', i === 0 ? 'false' : 'true');
        gsap.set(slide, i === 0
            ? { visibility: 'visible', zIndex: 1, xPercent: 0 }
            : { visibility: 'hidden', zIndex: 0, xPercent: 100 });
    });

    showCaption(slides[0]);
    startLoadingBar();
    scheduleAutoAdvance();

    if (document.readyState === 'complete') {
        activateDeferredImages();
    } else {
        window.addEventListener('load', activateDeferredImages, { once: true });
    }

    reducedMotion.addEventListener('change', scheduleAutoAdvance);

    return {
        next,
        prev,
        pause,
        resume,
        get index() {
            return currentIndex;
        },
        get total() {
            return total;
        },
    };
}
