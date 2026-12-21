import { setWasmUrl } from '@lottiefiles/dotlottie-wc';
import wasmUrl from '@lottiefiles/dotlottie-web/dotlottie-player.wasm?url';
import gsap from 'gsap';
import logoUrl from '../images/studio-guez-logo.lottie?url';

// dotlottie-wc inlines its renderer loader, which fetches the WASM from
// jsDelivr unless told otherwise. It reads that URL as soon as a <dotlottie-wc>
// is upgraded, so the element is only created after this call (see below).
// The WASM comes from the dotlottie-web version dotlottie-wc pins.
setWasmUrl(wasmUrl);

/**
 * Turns the header logo placeholder into the animated <dotlottie-wc> logo.
 *
 * @param {HTMLElement|null} placeholder element carrying the logo's attributes
 */
export function createLogo(placeholder) {
    if (!placeholder) {
        return null;
    }

    const el = document.createElement('dotlottie-wc');
    for (const { name, value } of placeholder.attributes) {
        el.setAttribute(name, value);
    }
    el.setAttribute('src', logoUrl);
    placeholder.replaceWith(el);

    return {
        /**
         * Plays two loops of the animation over `duration` seconds, easing out
         * and landing one frame before where it started.
         *
         * @param {number} duration
         */
        spin(duration) {
            const lottie = el.dotLottie;
            if (!lottie) return;

            const totalFrames = lottie.totalFrames;
            const frame = { value: lottie.currentFrame };

            lottie.pause();
            gsap.to(frame, {
                value: frame.value + totalFrames * 2 - 2,
                duration,
                ease: 'cubic-bezier(0.1, 0.95, 0.8, 1)',
                onUpdate() {
                    lottie.setFrame(frame.value % totalFrames);
                },
            });
        },
    };
}
