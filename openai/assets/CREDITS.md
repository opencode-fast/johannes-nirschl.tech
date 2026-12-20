# Assets

- Battle Bus · supplied by the project owner in `battle-bus/source/bus.zip` and `battle-bus/textures/`. Converted from OBJ to GLB with the supplied base color and normal maps. The package contained no material library or license file. The model is excluded from any general code license.
- [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) by Greg Zaal and Jarod Guest, Poly Haven · CC0 · tonemapped panorama, resized to 4096 pixels wide.
- Anton, Barlow and Barlow Condensed from Fontsource. SIL Open Font License texts alongside the fonts.
- Three.js 0.180.0, including GLTFLoader and RoundedBoxGeometry. MIT license in vendor/.

## Additional 3D models

Mint distributes these models under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The characters play fictional roles.

- [Man in Business Suit](https://mint.gg/free-3d-models/man-in-business-suit) as the board chair
- [Businessman with Briefcase](https://mint.gg/free-3d-models/businessman-with-briefcase) as the corporate spy
- [Mountain Chalet](https://mint.gg/free-3d-models/mountain-chalet)
- [Data Center Server Rack](https://mint.gg/free-3d-models/data-center-server-rack)
- [Graphics Card](https://mint.gg/free-3d-models/graphics-card)

The Dario deck, drone, neon lettering and radial badge are original procedural geometry, canvas artwork and SVG. The quest uses the shared [Three.js distribution](../quests/shared/vendor/LICENSE.txt) under the MIT license.

## Server interior

The drive trays (`server-bay.svg`), circuit traces (`backplane.svg`), cooling fans (`impeller.svg`) and light falloff (`strip-light.svg`) are original vector textures drawn for this game.

The motherboard and its illuminated circuit paths are drawn locally by `world/motherboard.js`.

## Skyline and road

- [Glass Skyscraper Tower](https://mint.gg/free-3d-models/glass-skyscraper-tower), [Art Deco Skyscraper](https://mint.gg/free-3d-models/art-deco-skyscraper), and [Glass Office Building](https://mint.gg/free-3d-models/glass-office-building) by Mint, CC0. Meshes simplified and embedded maps compressed for repeated use.
- [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) by Poly Haven, CC0. The panorama uses the 4096 px tonemapped sky and the matching 1K HDR for lighting.
- [Asphalt 02](https://polyhaven.com/a/asphalt_02) by Poly Haven, CC0. Original 1K road maps, retained in the asset library. The game now uses the motherboard surface.
- [Chinese Woman in Casual Clothes](https://mint.gg/free-3d-models/chinese-woman-in-casual-clothes) and [Realistic Young Asian Woman](https://mint.gg/free-3d-models/realistic-young-asian-woman) by Mint, CC0. The meshes are adapted to lie on the track and play fictional characters.

## Ride-on and rider

The [Kids Ride-On Car](https://mint.gg/free-3d-models/kids-ride-on-car), [Man Sitting on Chair](https://mint.gg/free-3d-models/man-sitting-on-chair) and [Black Motorcycle Helmet](https://mint.gg/free-3d-models/black-motorcycle-helmet) are Mint CC0 models. Textures are compressed locally. The driver's seated pose is adapted to the toy's controls.

## Cinematic sets

- [Car Interior Dashboard](https://mint.gg/free-3d-models/car-interior-dashboard) by Mint, CC0. Adapted for the shuttle with a custom instrument display, canopy, rails and wipers.
- [Executive Office Interior](https://mint.gg/free-3d-models/executive-office-interior) and [Black Leather Biker Jacket](https://mint.gg/free-3d-models/black-leather-biker-jacket) by Mint, CC0. Local models for the succession announcement and board interview.

## Narrator voice

The narration and quote clips in `voice/` were recorded offline with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache-2.0, voice `af_heart`) through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). One generic synthetic narrator reads every line and names the speaker first; no real person's voice is imitated. Re-record with `ai-ceo/audio/render-voice.py`.

## Real recordings (embedded, not hosted)

Jensen Huang's quotes play from the official YouTube uploads of NVIDIA, Stanford Graduate School of Business, Stanford SIEPR and PowerfulJRE through YouTube's embedded player (`ai-ceo/audio/youtube.js`). The recordings stay on YouTube under its terms; this repo stores only video ids and timestamps (`ai-ceo/story/quotes.js`).
