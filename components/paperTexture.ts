// Paper grain drawn once as a background image. The old shelf applied a live
// SVG filter to every spine and cover, which is very slow on iOS Safari.
const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='220'>" +
    "<filter id='p' x='0' y='0' width='100%' height='100%'>" +
    "<feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/>" +
    "<feDiffuseLighting lighting-color='white' surfaceScale='1'>" +
    "<feDistantLight azimuth='45' elevation='35'/>" +
    "</feDiffuseLighting></filter>" +
    "<rect width='100%' height='100%' filter='url(#p)'/></svg>";

export const PAPER_TEXTURE = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
