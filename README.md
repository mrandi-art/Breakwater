# Breakwater · Sunport

A single-player 3D browser game set on two coastal islands. Pick up a fare, race across the bridges, fly a helicopter or ride the surf. Sunport has eight jobs and a day–night cycle.

## Run locally

Install [Node.js 24](https://nodejs.org/) with npm. Extract the ZIP or clone the repository, then open a terminal in the folder containing `package.json`.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/) in a browser with WebGL 2. For later sessions, just run `npm run dev`. Press **Ctrl+C** to stop the server.

## Play

Follow the GPS to Sunstop Market, stop the car, press **F** to get out and talk to Jules with **E**. For another route, open **M → Street guide → Jobs**.

| Action | Keys |
| --- | --- |
| Drive, walk or swim | W A S D |
| Look around / change camera | Mouse / C |
| Enter or exit / interact | F / E |
| Handbrake or jump / sprint | Space / Shift |
| Helicopter up / down / landing assist | Space / Shift / F |
| Select gear / aim / fire | 1–5 / right click / left click |
| Rain / time of day / 1× or 10× speed | T / N / O |
| Map and pause / recover | M or Esc / R |

Gamepads and touch controls are supported. Open the map for device-specific controls. Choose **Graphics → Economy** if performance is slow.

Progress saves in your browser. Use **M → Progress → Export** before switching browsers or devices, then **Import** to continue.

## Build

Run `npm run build` and serve the contents of `dist/`. Preview with `npm run preview` at [http://127.0.0.1:4173/](http://127.0.0.1:4173/).

Built with Three.js (MIT). Textures and sky are adapted from [Poly Haven](https://polyhaven.com/) (CC0). Fonts include Archivo and Barlow Condensed (OFL 1.1) and Yellowtail (Apache 2.0). The build includes their license texts.
