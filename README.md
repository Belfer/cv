# Conor Damery
**Engine & Systems Programmer** · Real-time systems, from games to robotics · Breda, Netherlands

C/C++ programmer who works across the whole stack: engine architecture, rendering, physics simulation, audio, multithreading, scripting and netcode.
Technical lead on [Atan](https://store.steampowered.com/app/2707360/Atan/), winner of a BAFTA Student Award.

[Devlog](https://belfer.github.io/devlog/) · [GitHub](https://github.com/Belfer) · [LinkedIn](https://linkedin.com/in/conor-damery) · [Contact](https://belfer.github.io/cv/contact.html) · [CV (PDF)](Conor-Damery-CV.pdf)

---

## Featured projects

- **[Atan](https://store.steampowered.com/app/2707360/Atan/)**: UE5 adventure game on Steam, BAFTA Student Award. Technical lead in a 38-person team; core mechanics in C++ on ALS Refactored, designer systems moved to native code, build pipeline.
- **[MiniSynth](https://belfer.github.io/minisynth-docs/)**: Modular, polyphonic synthesizer released as a standalone app and VST3/VST2 plugin for Windows, macOS and Linux. 74 node types, audio-rate patching, synths saved as plain text.
- **Devl Engine** (source private, on request): Modular C++ engine succeeding my Gauntlet and R36S ([devlog](https://belfer.github.io/devlog/)) engines, and rpix, an earlier attempt on the Gauntlet engine at the same goal for Raspberry Pi. Unreal-style module system, OpenGL renderer, reflection and editor; builds for Windows and aarch64 handhelds. Still porting features; my game Lighthouse is built on it.
- **Gauntlet Engine** ([website and docs](https://belfer.github.io/Gauntlet/), [play Dungeon](https://belfer.github.io/Gauntlet/dungeon), [source](https://github.com/Belfer/Gauntlet), [original game](https://conorbuas.itch.io/gauntlet-like)): My C++ engine and editor, named after the arcade clone I first built solo in four weeks as a student. Wren-scripted gameplay with an in-editor script debugger, a scriptable render pipeline (HDR, bloom, outlines), materials whose properties come from their shaders, soft torch shadows, Unreal-style GameObject assets and one-click packaging. Its Dungeon demo has four playable heroes with a training room each, a descent into the Deep and two bosses.
- **[Kaleido](https://belfer.github.io/Kaleido/)**: Live-coding studio for geometric algebra, started alongside a lecture series given at Breda University of Applied Sciences. Klein PGA bound to Wren with hot reload, a script editor and debugger (my [ImWren](https://github.com/Belfer/ImWren) library), GPU motor rendering with no matrices, 11 interactive scenes (physics, IK skinning, a mirror puzzle, networking), animated lessons with MP4 export, a headless mode and 106 tests in CI.
- **[Crop Scanner Rover](https://www.linkedin.com/feed/update/urn:li:activity:7034537858061201409/)**: Agricultural rover used at Wageningen University; I wrote the sensor-fusion algorithm.
- **[Remnants In The Sand](https://buas.itch.io/remnants-in-the-sand)**: UE5 third-person stealth/exploration student game; one of four programmers.

**Earlier graphics & engine work:** [PointCloudViewer](https://github.com/Belfer/PointCloudViewer) (C++) · [Particles](https://github.com/Belfer/Particles), a 2D particle engine and editor (C++, GLSL) · [PhotonCaster](https://github.com/Belfer/PhotonCaster), a ray tracer and rasterizer (C++, GLSL) · [VertexMorphAnimDemo](https://github.com/Belfer/VertexMorphAnimDemo) (C++, OpenGL) · [Platform-Engine](https://github.com/Belfer/Platform-Engine) (Java, libGDX)

## Writing

[Game Engine Devlog](https://belfer.github.io/devlog/): tutorials on game engines, rendering and low-level systems, currently building a C++ engine for the R36S handheld.

## Experience

| Role | Company | Dates |
|---|---|---|
| Independent Developer (MiniSynth, Devl Engine, devlog) | Self-employed | 2024 – present |
| Technical Lead (Atan) | Breda University of Applied Sciences | Sep 2023 – Jun 2024 |
| Programmer (graphics engine & 3D tools for industrial HMI) | Pliant, Partner in Technical Solutions | Dec 2017 – Apr 2021 |
| Lead Programmer (taxi-safety Android app: GPS tracking, panic alerts) | Cabalry Ltd. | Dec 2014 – May 2016 |

## Skills

**C, C++, C#, GLSL** (working knowledge: Lua, Python, Java) · custom engines · rendering (OpenGL, Vulkan) · animation · physics simulation · audio DSP & VST plugins · multithreading · scripting integration · netcode · memory management · profiling · robotics & sensor fusion · Unreal Engine 5, Unity, Godot · Visual Studio, CMake, Jenkins, CI/CD · RenderDoc, gdb, Valgrind, sanitizers · Git, Perforce

**Platforms:** Windows, Linux, macOS, Android, PS5 & Nintendo Switch (cross-platform architecture), embedded Linux (RK3326, Raspberry Pi)

**Libraries:** GLFW, SDL2, SFML, glad/GLEW, Dear ImGui, GLM, Klein, Assimp, cgltf, tinyobjloader, stb, miniaudio, ENet, Wren, LuaJIT, Bullet, yyjson, EOS SDK, cereal, Box2D, libGDX

## Education & awards

- Breda University of Applied Sciences: Game and Interactive Media Design (2020 – present; resumed Sep 2026 after a two-year break)
- St. John's Central College: FETAC Level 6, Game and Interactive Media Design (2014 – 2015)
- BAFTA Student Award (Games) for Atan
- edX Verified Certificate: Computer Graphics

---

### About this site

Static HTML/CSS. The animated background is a domain-warped noise shader in WebGL2 ([background.js](background.js)), built on [Inigo Quilez's domain-warping technique](https://iquilezles.org/articles/warp/). The page has a print layout for the CV. `python tools/build-cv-pdf.py` builds `Conor-Damery-CV.pdf` from it, filling in contact details from a local, git-ignored `cv-private.json` so they never appear in the site's source. The contact page sends messages through [Web3Forms](https://web3forms.com).
