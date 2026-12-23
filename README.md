# Aurelia Cinema 3D — Interactive Theater Seat Booking

An interactive 3D WebGL cinema hall booking application built with **Vite** and **Three.js**.

## Download & Run Locally (ZIP)

Anyone can download the project as a ready-to-run ZIP package and launch it locally (requires [Node.js](https://nodejs.org/) 18+):

- **Direct Local Runner ZIP (v1.0.0):** [`aurelia-cinema-3d-local.zip`](https://github.com/shreyanshhhhhhhh/3d/releases/download/v1.0.0/aurelia-cinema-3d-local.zip)
- **Latest Repository Source ZIP:** [`3d-main.zip`](https://github.com/shreyanshhhhhhhh/3d/archive/refs/heads/main.zip)

### Quick Start After Unzipping

- **Windows:** Double-click `run-local.bat` (installs dependencies automatically on first run and opens `http://localhost:5173`).
- **macOS / Linux:** Run `./run-local.sh` in Terminal (`chmod +x run-local.sh` if needed).
- **Manual CLI:**
  ```bash
  npm install
  npm run dev
  ```

## Features

- **Full 3D Auditorium (`158` seats across `11` tiered rows `A–K`)**:
  - **Front Screen Lounge (`Rows A–B`)**: Slate-grey floor section with deep-tilt lounge chairs and ottomans.
  - **Classic Plush (`Rows C–F`)**: Ash-grey lower orchestra section.
  - **Atmos Premium (`Rows G–I`)**: Deep-graphite section with acoustic winged headrests.
  - **VIP Sovereign Recliners (`Rows J–K`)**: Obsidian-black top deck behind a smoked-glass balustrade with reclined wingback seats, extended footrests, and side cocktail tables.
- **Dark Crimson Theater Atmosphere**: Dark-red and light-red glowing acoustic side walls, black seats with white borders that illuminate golden upon selection, and a curved IMAX projection screen featuring *Spider-Man: Into the Spider-Verse* multiverse artwork.
- **Dynamic Hover Camera & Seat POV**: Smooth spring-damped camera tracking as you hover from the front screen rows up to the top VIP balcony, plus an elevation slider, camera presets, free 3D orbit/zoom, and eye-level **Seat POV** (`Double-click` or `V`).
- **Booking Flow**: Live seat inspector, ticket & fee breakdown, and native `<dialog>` confirmation modal that locks booked seats directly in the 3D scene.
