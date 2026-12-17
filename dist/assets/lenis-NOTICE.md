# Lenis

Lenis 1.3.31, by darkroom.engineering, licensed under the MIT license.

Source: https://github.com/darkroomengineering/lenis
Package: https://www.npmjs.com/package/lenis/v/1.3.31

`lenis.mjs` and `lenis.min.js` are the package's original ES module and minified
browser build. The license is preserved in
`lenis-LICENSE.txt`. `scripts/build.mjs` packages the minified engine with `src/scroll.js`
into the preloaded `dist/scroll.js`, avoiding a second startup request. The engine
is instantiated for desktop wheel scrolling only; mobile touch scrolling and
reduced-motion preferences use native scrolling.
