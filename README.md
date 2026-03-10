# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
"# MyBot"  

## MyBot Environment Setup

If you see `OpenRouter auth failed (401)`, your API key is invalid/missing in environment variables.

1. Copy `.env.example` to `.env`.
2. Set valid keys:

```env
VITE_OPENROUTER_API_KEY=your_valid_openrouter_key
VITE_TAVILY_API_KEY=your_tavily_key
VITE_YOUTUBE_API_KEY=your_youtube_key
VITE_ELEVENLABS_API_KEY=your_elevenlabs_key
```

3. Restart dev server after changing `.env`.

For Netlify, add the same variables under:
`Site settings -> Environment variables` and redeploy.
