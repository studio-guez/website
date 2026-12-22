/** Columns of the lightness grid sampled from a slide (rows follow the viewport ratio). */
const GRID_WIDTH = 48;

/** Average lightness (0–1) above which anything drawn on top must be black. */
const LIGHT_THRESHOLD = 0.6;

/** How long to wait for a slide image that hasn't loaded yet. */
const LOAD_TIMEOUT = 3000;

/**
 * Measures how light each part of the viewport is when `slide` is displayed at
 * rest, so the logo, caption and controls drawn over it can switch between
 * white (dark image) and black (light image).
 *
 * @param {HTMLElement} slide a `.slide` figure
 * @returns {Promise<{ at: (rect: DOMRect) => 'light'|'dark' }>}
 */
export async function measureTone(slide) {
    const width = GRID_WIDTH;
    const height = Math.max(1, Math.round((GRID_WIDTH * window.innerHeight) / window.innerWidth));
    const scale = width / window.innerWidth;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    context.fillStyle = getComputedStyle(slide).backgroundColor;
    context.fillRect(0, 0, width, height);

    const img = slide.querySelector('img');
    if (img && await isLoaded(img)) {
        drawAsDisplayed(context, img, scale);
    }

    const { data } = context.getImageData(0, 0, width, height);
    const lightness = new Float32Array(width * height);
    for (let i = 0; i < lightness.length; i++) {
        lightness[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
    }

    return {
        at(rect) {
            const left = clamp(Math.floor(rect.left * scale), 0, width - 1);
            const right = clamp(Math.ceil(rect.right * scale), left + 1, width);
            const top = clamp(Math.floor(rect.top * scale), 0, height - 1);
            const bottom = clamp(Math.ceil(rect.bottom * scale), top + 1, height);

            let sum = 0;
            for (let y = top; y < bottom; y++) {
                for (let x = left; x < right; x++) {
                    sum += lightness[y * width + x];
                }
            }

            return sum / ((right - left) * (bottom - top)) > LIGHT_THRESHOLD ? 'light' : 'dark';
        },
    };
}

/**
 * Sets `data-tone` on every element carrying it, from what lies beneath it.
 *
 * @param {{ at: (rect: DOMRect) => 'light'|'dark' }} tone
 * @param {Iterable<HTMLElement>} elements
 */
export function applyTone(tone, elements) {
    for (const element of elements) {
        element.dataset.tone = tone.at(element.getBoundingClientRect());
    }
}

/**
 * Draws the image where CSS puts it once the slide is at rest: layout box from
 * offset* (which ignore the GSAP transforms used during transitions) and the
 * object-fit rules of resources/css/site.css.
 */
function drawAsDisplayed(context, img, scale) {
    const box = { x: img.offsetLeft, y: img.offsetTop, w: img.offsetWidth, h: img.offsetHeight };
    const fit = getComputedStyle(img).objectFit;
    const ratio = fit === 'cover'
        ? Math.max(box.w / img.naturalWidth, box.h / img.naturalHeight)
        : Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
    const w = fit === 'fill' ? box.w : img.naturalWidth * ratio;
    const h = fit === 'fill' ? box.h : img.naturalHeight * ratio;

    context.save();
    context.beginPath();
    context.rect(box.x * scale, box.y * scale, box.w * scale, box.h * scale);
    context.clip();
    context.drawImage(img, (box.x + (box.w - w) / 2) * scale, (box.y + (box.h - h) / 2) * scale, w * scale, h * scale);
    context.restore();
}

function isLoaded(img) {
    if (img.complete && img.naturalWidth > 0) {
        return Promise.resolve(true);
    }

    return new Promise((resolve) => {
        const done = (result) => {
            clearTimeout(timer);
            resolve(result);
        };
        const timer = setTimeout(() => done(false), LOAD_TIMEOUT);
        img.addEventListener('load', () => done(true), { once: true });
        img.addEventListener('error', () => done(false), { once: true });
    });
}

function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
}
