<p align="center">
  <img src="assets/icons/icon.jpg" alt="Bungee Dodge logo" width="136" height="136" style="border-radius: 30px;">
</p>

<h1 align="center">Bungee Dodge — Off-Work Rooftop Jumper</h1>

<p align="center">
  A zero-dependency, offline-ready <strong>charge-to-jump × obstacle dodging × micro-roguelike</strong> casual H5 game built with vanilla HTML5 Canvas 2D, CSS3, and ES2017 JavaScript.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.2.0-ff385c?style=flat-square" alt="Version 1.2.0">
  <img src="https://img.shields.io/badge/HTML5-Canvas_2D-E34F26?style=flat-square&amp;logo=html5&amp;logoColor=white" alt="HTML5 Canvas 2D">
  <img src="https://img.shields.io/badge/JavaScript-ES2017_Vanilla-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=black" alt="ES2017 Vanilla JS">
  <img src="https://img.shields.io/badge/Web_Audio-Synth-2b9cd8?style=flat-square" alt="Web Audio Synth">
  <img src="https://img.shields.io/badge/Sweep_Test-10000_Platforms_Pass-339933?style=flat-square&amp;logo=nodedotjs&amp;logoColor=white" alt="10000 Platforms Verified">
</p>

<p align="center">
  <a href="README.md">中文</a> | <strong>English</strong>
</p>

---

## Overview

Hold to charge, release to leap across cozy office desks, boba milk-tea cups, shipping boxes, beds, springs, and collapsing pie platforms while dodging flying boss pans, urgent notification pings, and Monday alarm clocks! Draft roguelike perks at rest stations, accept mandatory high-multiplier curses at boss milestones, earn free in-game coins to unlock **6 cel-shaded chibi mascots with bespoke takeoff/air/landing VFX**, and export a **3:4 run summary poster** at the end of every run.

## Live Screenshots

| Interactive Home Stage & Difficulty Picker | Character Wardrobe & Live VFX Showcase |
| :---: | :---: |
| <img src="assets/screenshots/01-home.png" alt="Home Screen" width="280"> | <img src="assets/screenshots/02-character-shop.png" alt="Character Wardrobe & Live VFX" width="280"> |
| **Charge-Arc Aiming & 60Hz Fixed-Step Gameplay** | **Coin Rewards & 3:4 Run Poster Export** |
| <img src="assets/screenshots/03-gameplay.png" alt="Gameplay" width="280"> | <img src="assets/screenshots/04-result-poster.png" alt="Result Screen & Poster" width="280"> |

## Key Features

- **Frame-Rate Independent 60Hz Fixed-Step Physics & Swept CCD**:
  - Uses a `1/60s` half-step integrator with `1.8×` asymmetric fall gravity, `0.5×` apex hang, `6-tick` coyote time, `7-tick` jump buffer, and `18%` edge ledge-snap forgiveness — producing identical landing coordinates at 30, 60, and 144 FPS.
  - Continuous swept AABB & swept circle collision guarantees zero tunneling against thin platforms and high-speed flying obstacles.
- **6 Unlockable Chibi Mascots with Bespoke VFX (Purely Cosmetic)**:
  - **Tangerine Capybara** (free starter): citrus leaves & warm hot-spring ripples
  - **Ragdoll Cat** (280 coins): pink hearts, star dust & cat paw landing stamp
  - **On-Time Shiba** (580 coins): anime speed lines & fiery orange-gold sparks
  - **Night-Owl Panda** (980 coins): swirling emerald bamboo leaves & dual ripples
  - **Boba Lop Bunny** (1,500 coins): velocity-reactive floppy ears, brown sugar boba & cream puffs
  - **Lucky Frog** (2,200 coins): hovering 3D gold ingot, lotus halo & gold coin fountain
  - Tap any character card inside the Wardrobe to preview its real-time jump, trail, and landing VFX before unlocking.
- **Sawtooth Roguelike Pacing & Seeded Daily Runs**:
  - 3 difficulty tiers, Daily Seed mode, 12 positive perks, and 6 mandatory Boss curses backed by 3 isolated deterministic PRNG streams — verified across **200 seeds × 50 floors (10,000 platforms)** with 100% reachability even under peak headwind.
- **Zero External Media**:
  - 100% procedural Canvas 2D vector art, Trauma² smooth screen shake, real-time hit-stop, and native `Web Audio API` synthesized SFX with `±6%` pitch variation.

## Quick Start

Zero npm dependencies and zero build step:

- **Option A**: Open [`index.html`](index.html) directly in a modern browser.
- **Option B**: Serve locally via HTTP:
  ```powershell
  python -m http.server 8080
  ```
  Then visit [http://127.0.0.1:8080](http://127.0.0.1:8080) (mobile portrait viewport recommended).

## Running Automated Tests

Requires Node.js 18+:

```powershell
node test.mjs
```
