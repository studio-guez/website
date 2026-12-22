import { setWasmUrl } from '@lottiefiles/dotlottie-wc';
import wasmUrl from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';
import gsap from 'gsap';
import logoUrl from '../images/studio-guez-logo.lottie?url';

// dotlottie-wc inlines its renderer loader, which fetches the WASM from
// jsDelivr unless told otherwise. It reads that URL as soon as a <dotlottie-wc>
// is upgraded, so elements are only created after this call (see below).
// The WASM comes from the dotlottie-web version dotlottie-wc pins.
setWasmUrl(wasmUrl);

/** Frame of the animation showing the brush "studio guez" logo. */
const BRUSH_FRAME = 8;

/** Frames of studio-guez-logo.lottie that show the same letterforms. */
const IDENTICAL_FRAMES = [[0, 1], [2, 3], [5, 6]];

const looksAlike = (a, b) => a === b || IDENTICAL_FRAMES.some((pair) => pair.includes(a) && pair.includes(b));

/** Duration (s) of one loop through every letterform. */
const LOOP_DURATION = 0.7;

/**
 * Turns a placeholder element into an animated <dotlottie-wc> logo that rests
 * on one frame of the animation.
 *
 * @param {HTMLElement|null} placeholder element carrying the logo's attributes (class, role, aria-label…)
 * @param {{ frame?: number|'random', step?: number|'random', align?: [number, number] }} [options]
 *   frame: shown at rest at first ('random': any, drawn once loaded);
 *   step: frames the rest frame moves on after every spin (0 = always the
 *   same; 'random' = any frame that looks different from the current one);
 *   align: where the artwork sits when the element is not the animation's
 *   shape ([0, 1] = bottom left, default centred)
 */
export function createLogo(placeholder, { frame = BRUSH_FRAME, step = 0, align = [0.5, 0.5] } = {}) {
    if (!placeholder) {
        return null;
    }

    const el = document.createElement('dotlottie-wc');
    for (const { name, value } of placeholder.attributes) {
        el.setAttribute(name, value);
    }
    el.setAttribute('src', logoUrl);
    // Through the element, not its player: the element re-applies its own
    // configuration to the player whenever it reconfigures it.
    el.layout = { fit: 'contain', align };
    // Redraw the canvas at its new size when the element is resized; otherwise
    // the bitmap drawn at load time gets stretched out of proportion.
    el.renderConfig = { autoResize: true };
    placeholder.replaceWith(el);

    let restFrame = frame === 'random' ? 0 : frame;
    let tween = null;

    const nextRest = (current, total) => {
        if (step !== 'random') {
            return (current + step) % total;
        }

        const others = [...Array(total).keys()].filter((candidate) => !looksAlike(candidate, current));
        return others[Math.floor(Math.random() * others.length)];
    };

    // The element creates its player as soon as it is connected; `load` is
    // emitted by the player, not as a DOM event.
    const ready = new Promise((resolve) => {
        const lottie = el.dotLottie;
        const onLoad = () => {
            lottie.removeEventListener('load', onLoad);
            if (frame === 'random') {
                restFrame = Math.floor(Math.random() * lottie.totalFrames);
            }
            lottie.setFrame(restFrame);
            resolve();
        };

        if (lottie.isLoaded) {
            onLoad();
        } else {
            lottie.addEventListener('load', onLoad);
        }
    });

    return {
        element: el,

        /** Resolves once the animation is loaded and showing its rest frame. */
        ready,

        /** Frame currently shown at rest. */
        get frame() {
            return restFrame;
        },

        /**
         * Plays one loop through every letterform and stops on the next rest
         * frame (see `step`). Called mid-spin, it carries straight on to the
         * next stop instead.
         *
         * @param {number} [duration] seconds
         * @returns {Promise<void>} resolves once it has stopped
         */
        spin(duration = LOOP_DURATION) {
            const lottie = el.dotLottie;
            if (!lottie?.isLoaded) return Promise.resolve();

            const total = lottie.totalFrames;
            const current = { value: lottie.currentFrame };
            const spinning = tween?.isActive() ?? false;

            restFrame = nextRest(restFrame, total);
            let end = restFrame;
            while (end <= current.value || (!spinning && end < current.value + total)) {
                end += total;
            }

            tween?.kill();

            return new Promise((resolve) => {
                tween = gsap.to(current, {
                    value: end,
                    duration,
                    ease: 'power2.out',
                    onUpdate() {
                        lottie.setFrame(current.value % total);
                    },
                    onComplete: resolve,
                    onInterrupt: resolve,
                });
            });
        },

        /**
         * Changes the frame shown at rest (e.g. per breakpoint).
         *
         * @param {number} value
         */
        rest(value) {
            restFrame = value;
            tween?.kill();
            el.dotLottie?.setFrame(restFrame);
        },
    };
}
