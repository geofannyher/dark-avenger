# Assets

- `assassin/` : model karakter (GLB atau FBX, sudah ada rangka) dan pedang terpisah.
- `assassin/anim/` : klip Mixamo (FBX). Nama file ikut tabel di bawah.

Setelan download Mixamo:
- Format `FBX Binary (.fbx)`, 30 FPS, Keyframe Reduction `none`.
- Satu file `With Skin` (idle.fbx), sisanya `Without Skin`.
- Centang `In Place` kalau pilihannya ada.
- Semua klip diambil dari satu karakter Mixamo yang sama.

| File | Kata kunci di Mixamo |
| --- | --- |
| idle.fbx | sword idle, dual wield idle |
| run.fbx | run, sword run |
| a1.fbx | sword slash |
| a2.fbx | sword slash, arah sebaliknya |
| a3.fbx | dual weapon combo, uppercut slash |
| hit.fbx | hit reaction |
| dead.fbx | death |
| roll.fbx | roll, dodge |
| whirl.fbx | spin attack, 360 slash |
| dash.fbx | stab, lunge |
| cast.fbx | cast spell, magic attack |
| cuts.fbx | sword combo |
| down.fbx | knocked down, getting up |
| help.fbx | kneeling |
| win.fbx | victory, taunt |

7 baris pertama cukup untuk tahap awal.

Catat link sumber dan lisensi tiap model di `assassin/SOURCE.md`.
