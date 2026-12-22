// Minimal CSS module declaration so root tsconfig.json does not need
// "types": ["vite/client"], which triggers TS2688 in Vercel's api/ TS 7.0.2 build.
declare module '*.css';
