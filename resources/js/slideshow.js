import gsap from 'gsap';

/** Seconds each image stays before autoplay moves on. */
const DISPLAY_DURATION = 5;

/** Transition length for autoplay, and for clicks, keys and swipes (snappier). */
const AUTO_DURATION = 1.5;
const MANUAL_DURATION = 0.9;

/** A transition still running when another is asked for finishes within this. */
const HURRY_DURATION = 0.12;

const PARALLAX_AMOUNT = 0.8;
const ZOOM_START = 1.2;
const ZOOM_END = 1;
const MAX_QUEUE = 4;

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
 * @param {{ caption?: HTMLElement|null }} [elements]
 */
export function createSlideshow(root, { caption = null } = {}) {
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
    let timeline = null;

    function showCaption(slide) {
        if (caption) {
            caption.textContent = slide.querySelector('figcaption')?.textContent ?? '';
        }
    }

    function cancelAutoAdvance() {
        autoAdvanceTimer?.kill();
        autoAdvanceTimer = null;
    }

    function scheduleAutoAdvance() {
        cancelAutoAdvance();
        if (isPaused || reducedMotion.matches || total < 2) return;
        autoAdvanceTimer = gsap.delayedCall(DISPLAY_DURATION, () => enqueue(1, AUTO_DURATION));
    }

    /**
     * Queues a step. Steps (not target indexes) are queued so that several
     * quick clicks move several images.
     *
     * @param {1|-1} direction side the new slide enters from: 1 = right (next), -1 = left (previous)
     * @param {number} duration seconds
     */
    function enqueue(direction, duration) {
        if (queue.length >= MAX_QUEUE) return;
        queue.push({ direction, duration });
        cancelAutoAdvance();

        if (isAnimating) {
            hurry(timeline);
        } else {
            processQueue();
        }
    }

    /** Speeds a running transition up so it ends within HURRY_DURATION. */
    function hurry(transition) {
        const remaining = transition.duration() - transition.time();
        if (remaining > HURRY_DURATION) {
            transition.timeScale(remaining / HURRY_DURATION);
        }
    }

    function processQueue() {
        if (isAnimating || queue.length === 0) return;

        const { direction, duration } = queue.shift();
        const targetIndex = (currentIndex + direction + total) % total;

        isAnimating = true;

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
            detail: { from: currentIndex, to: targetIndex, direction, duration, slide: toSlide },
        }));

        timeline = gsap.timeline({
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
                    scheduleAutoAdvance();
                }
            },
        });

        // New slide slides in with zoom out + clip-path reveal.
        timeline.to(toSlide, { xPercent: 0, clipPath: clipTo, duration, ease: 'expo.out' }, 0);
        timeline.to(toPic, { scale: ZOOM_END, duration, ease: 'expo.out' }, 0);

        // Old slide parallaxes out with zoom in.
        timeline.to(fromSlide, { xPercent: -direction * PARALLAX_AMOUNT * 100, duration, delay: duration * 0.1, ease: 'expo.out' }, 0);
        timeline.to(fromPic, { scale: ZOOM_START, duration, delay: duration * 0.1, ease: 'expo.in' }, 0);

        // More steps waiting: don't linger on this one.
        if (queue.length > 0) hurry(timeline);

        showCaption(toSlide);
    }

    function next() {
        enqueue(1, MANUAL_DURATION);
    }

    function prev() {
        enqueue(-1, MANUAL_DURATION);
    }

    function pause() {
        isPaused = true;
        cancelAutoAdvance();
    }

    function resume() {
        isPaused = false;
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
