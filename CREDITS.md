# Credits

## Fonts
- Saira and Saira Extra Condensed by Omnibus-Type (The Saira Project Authors), SIL Open Font License 1.1, self-hosted through Fontsource. License texts: `public/fonts/LICENSE-Saira-OFL-1.1.txt` and `public/fonts/LICENSE-Saira-Extra-Condensed-OFL-1.1.txt`.

## Code
The site is built with open-source libraries, including React, three.js, React Three Fiber, drei, postprocessing and Zustand. Every license is in `public/THIRD-PARTY-LICENSES.txt` (regenerate with `npm run licenses`).

## Audio
All files were decoded and re-encoded to AAC (`.m4a`) for the web. Nothing else was changed.

| Site file | Original file | Pack | Author | License |
|---|---|---|---|---|
| `public/audio/engine.m4a` | `spaceEngineLow_000.ogg` | Sci-fi Sounds | Kenney (kenney.nl) | CC0 1.0 |
| `public/audio/impact.m4a` | `explosionCrunch_000.ogg` | Sci-fi Sounds | Kenney (kenney.nl) | CC0 1.0 |
| `public/audio/scan.m4a` | `forceField_001.ogg` | Sci-fi Sounds | Kenney (kenney.nl) | CC0 1.0 |
| `public/audio/door.m4a` | `doorOpen_000.ogg` | Sci-fi Sounds | Kenney (kenney.nl) | CC0 1.0 |
| `public/audio/ui.m4a` | `select_001.ogg` | Interface Sounds | Kenney (kenney.nl) | CC0 1.0 |
| `public/audio/black-hole.m4a` | `sonify5_perseus.mp3` | Perseus galaxy cluster sonification | NASA/CXC/SAO | NASA media guidelines |

- Kenney license: the `License.txt` inside each pack states Creative Commons Zero (CC0). Credit is not required but is given in the site footer.
- Perseus sonification credit, shown in the site: "NASA/CXC/SAO. Led by the Chandra X-ray Center with NASA's Universe of Learning; Kimberly Arcand (CXC), Matt Russo and Andrew Santaguida (SYSTEM Sounds)." Chandra's image use policy asserts no copyright and asks for credit. No NASA or Chandra logo is used, and no endorsement is implied.
- Ambient bed: generated in code. No other downloaded sound is shipped.

## Textures
None. All planets, rings, the sun and the nebulae are procedural shaders.

## Face detection demo
The demo runs a real face detection model in the visitor's browser. Every file is hosted with the site, and nothing is sent anywhere else.

### Model and runtime
- **MediaPipe BlazeFace (short range)** by Google, Apache License 2.0. Site file: `public/models/face-detection/blaze_face_short_range.tflite` (229,746 bytes, the same file as on the model card: https://huggingface.co/litert-community/MediaPipe-FaceDetector-BlazeFace-Short-Range).
- **MediaPipe Tasks for Web** (`@mediapipe/tasks-vision` 0.10.21) by Google, Apache License 2.0. Its WebAssembly runtime is copied to `public/models/mediapipe-wasm/`.
- License text: `public/models/LICENSE-Apache-2.0.txt`, from apache.org.
- The demo tells visitors that this is not the owner's ESP32-S3 model.

### Sample photos
All six photos are CC0 1.0 (public domain), from Wikimedia Commons, where they are mirrored from Unsplash. They were resized to 1200px versions and 320px thumbnails, and all metadata was removed. Nothing else was changed. None shows a celebrity. Credit is not required, but it is given in the demo.

| Site file | Commons file | Author | Original page | License |
|---|---|---|---|---|
| `public/media/face-demo/one-face.jpg` | https://commons.wikimedia.org/wiki/File:A_friend._(Unsplash).jpg | Ishan (seefromthesky) | https://unsplash.com/photos/Xq3HuGaiydk | CC0 1.0 |
| `public/media/face-demo/faces-far.jpg` (shown as "Hard case: faces farther away") | https://commons.wikimedia.org/wiki/File:Ben_White_2016-09-01_(Unsplash).jpg | Ben White | https://unsplash.com/photos/s1ihVBg5tbI | CC0 1.0 |
| `public/media/face-demo/two-faces.jpg` | https://commons.wikimedia.org/wiki/File:Don't_Smile_(Unsplash).jpg | Gonzalo Arnaiz | https://unsplash.com/photos/Nd63Kscv2XI | CC0 1.0 |
| `public/media/face-demo/no-face.jpg` | https://commons.wikimedia.org/wiki/File:Aaron_Benson_2017-01-25_(Unsplash_hgV_wOqNp3Y).jpg | Aaron Benson | https://unsplash.com/photos/hgV_wOqNp3Y | CC0 1.0 |
| `public/media/face-demo/low-light.jpg` | https://commons.wikimedia.org/wiki/File:A_broken_heart._(Unsplash).jpg | Eric Nopanen | https://unsplash.com/photos/A2fOLXgIe6k | CC0 1.0 |
| `public/media/face-demo/side-view.jpg` | https://commons.wikimedia.org/wiki/File:90s_Chic_(Unsplash).jpg | Les Anderson | https://unsplash.com/photos/NJuVrqoG2AE | CC0 1.0 |

Each also has a thumbnail with the same name ending in `-thumb.jpg`.

## Social preview
The link-preview images in `public/og/` were made for this site from its own text, with the self-hosted Saira fonts.
