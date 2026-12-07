// Ambient module declarations for stylesheet side-effect imports
// (e.g. `import "bootstrap/dist/css/bootstrap.min.css"`).
// TypeScript 6 reports unresolved side-effect imports (TS2882) unless a
// declaration like this exists, because CSS files are handled by the bundler.
declare module "*.css";
