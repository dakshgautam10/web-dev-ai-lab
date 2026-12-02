# Exp 3 — BunkMeter (JavaScript & DOM)

**Daksh Gautam** · B.Tech CSE, JECRC University · Web Development using AI Lab

A subject-wise attendance tracker that tells you how many classes you can skip — or must attend — to stay above the minimum.

## Features
- Add subjects with validation (no duplicates, attended ≤ held)
- One click listener on the list (event delegation) for Present / Absent / Delete; double-click a name to rename (contentEditable)
- Maths: can skip = ⌊attended / t − held⌋, must attend = ⌈(t·held − attended) / (1 − t)⌉
- Overall SVG ring, filters (All / Safe / In danger), live search (`/`), target slider 50–95 %, Undo (Ctrl+Z), log, localStorage

## Run
Open `index.html`.
