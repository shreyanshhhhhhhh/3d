# Aurelia Cinema 3D — Interactive Theater Seat Booking

An interactive 3D WebGL cinema hall booking application built with **Vite** and **Three.js**.

## Features

- **Full 3D Auditorium (`158` seats across `11` tiered rows `A–K`)**:
  - **Front Screen Lounge (`Rows A–B`)**: Slate-grey floor section with deep-tilt lounge chairs and ottomans.
  - **Classic Plush (`Rows C–F`)**: Ash-grey lower orchestra section.
  - **Atmos Premium (`Rows G–I`)**: Deep-graphite section with acoustic winged headrests.
  - **VIP Sovereign Recliners (`Rows J–K`)**: Obsidian-black top deck behind a smoked-glass balustrade with reclined wingback seats, extended footrests, and side cocktail tables.
- **Dark Crimson Theater Atmosphere**: Dark-red and light-red glowing acoustic side walls, black seats with white borders that illuminate golden upon selection, and a curved IMAX projection screen featuring *Spider-Man: Into the Spider-Verse* multiverse artwork.
- **Dynamic Hover Camera & Seat POV**: Smooth spring-damped camera tracking as you hover from the front screen rows up to the top VIP balcony, plus an elevation slider, camera presets, free 3D orbit/zoom, and eye-level **Seat POV** (`Double-click` or `V`).
- **Booking Flow**: Live seat inspector, ticket & fee breakdown, and native `<dialog>` confirmation modal that locks booked seats directly in the 3D scene.

## Run Locally

```bash
npm install
npm run dev
```
