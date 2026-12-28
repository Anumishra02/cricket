# Crease interface

Run npm ci and npm run dev here with FastAPI running on port 7860. Run npm run build before testing the packaged site. From the project root run node frontend/check-ui.mjs and node frontend/smoke.mjs with Edge installed.

TypeScript and Tailwind 4 are already configured in tsconfig.json, vite.config.mjs and style.css. The @ alias points to this frontend directory. components.json maps @/components/ui to the reusable controls directory so the shadcn CLI and imported snippets agree on paths. Use npx shadcn@latest add dialog from this folder to add a dialog. For a fresh Vite TypeScript project install tailwindcss and @tailwindcss/vite, register the Vite plugin, import Tailwind in your stylesheet, configure the alias and run npx shadcn@latest init.

The supplied BlendCursor mounts once in src.tsx. The standalone usage example lives in components/demo.tsx. No context provider is needed. Pointer effects are disabled for touch and reduced motion. The native pointer remains available.

Design references include [Liquid Glass Design](https://liquidglassdesign.com/) and [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill). The [cricket photograph](https://images.unsplash.com/photo-1531415074968-036ba1b575da) is served locally, along with Manrope via Fontsource.

![Desktop dashboard](dashboard.jpg)
