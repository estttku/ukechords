# <UkeChords/>

Offline-first Ukulele Theory & Practice Workbench built as a single-file web application.

## Features
- **Progression Analyzer**: Key detection, Roman numeral analysis, voice leading, tension meter, and chord substitutions.
- **Chord Library & Shapes**: Voicing generator for High-G, Low-G, Baritone, D-Tuning, and custom tunings, plus movable barre and chord shapes with A4 print sheets.
- **Reverse Chord Namer & Scales**: Interactive fretboard chord identification, scale/mode boxes, and chord overlays.
- **Chromatic Tuner**: Real-time microphone pitch detection (MPM) with adjustable noise gate and piano reference.
- **Jam Looper**: Karplus-Strong nylon-string synth with 22 strum patterns, 16 fingerpicking/hybrid patterns, custom builder, and speed trainer.
- **Songbook (ChordPro)**: Local IndexedDB song manager with transposition, capo calculator, ZIP batch import/export, and text-to-`.cho` converter.
- **Ear Trainer**: Note guessing on piano (1–3 octaves), interval/triad recognition, and pitch matching.

## Quick Start

```bash
bun install
bun dev
```

## Build Standalone Single-File HTML

```bash
bun run build
```

Outputs a self-contained `dist/index.html` that works 100% offline.

## License

GNU Affero General Public License v3.0 (AGPL-3.0).

