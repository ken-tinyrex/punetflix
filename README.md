# Punetflix

A small, responsive streaming site drawn with [PixiJS](https://pixijs.com).

```sh
npm install
npm run dev      # local development
npm run build    # production files in dist/
```

- `src/catalog.js`: films, rows and hero picks. Add a film here and its 16:9 still in `public/art/<id>.jpg`.
- `src/main.js`: layout, scrolling, routes and the details panel.
- `src/ui.js`: colours, text, buttons and textures.
- `src/player.js`: the video player, a native `<video>`.
- `src/store.js`: My List and watch progress, saved in the browser.

Films stream from the Internet Archive. Blender films are CC BY (credited on each film's panel); the rest are listed there as public domain or openly licensed. Check the rights for your country before launching publicly.
