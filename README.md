# OmniDex tablet review

This branch contains 40 ordered Git patches for the wall tablet. It has its own root commit. The original base and the full application history are separate from this branch.

## What is included

* Patches 01–15 cover the game art, touch hints, collection icons, card layout and smoother 3D loading.
* Patches 16–23 add the neighborhood chapter, puzzles, fox deliveries and their tests.
* Patches 24–36 cover the scanner, badges, calendar, Santa flight, quiz choices and wall styles.
* Patches 37–40 add six optional 3D surprises, the 25-star neighborhood unlock, speaking frames for the professor and illustrated evidence in Cryptid Corner.

The PNG assets travel with the patches. Credits are in the changes to `docs/CREDITS-ASSETS.md`. The six wall models are included below. Without them, those buttons keep their original drawings. Other 3D assets remain separate.

## Replay on a compatible checkout

The series requires the exact original base below. The public wall branch alone lacks that base. The example creates a new local worktree from a checkout which already has that commit. Run it from the repository root and choose an unused folder.

```sh
base=2cb4ad3e9e2647618867605ff00e955b54225b8d
git cat-file -e "$base^{commit}" &&
git worktree add --detach ../omnidex-preview "$base" &&
git -C ../omnidex-preview am "$PWD"/patches/*.patch
```

The expected final Git tree is `4405cd05aef77b7d654d20faa018851bd9f22a06`. Check it with `git -C ../omnidex-preview rev-parse 'HEAD^{tree}'`. Patch author headers use a generic address for privacy, so replayed commit IDs will differ.

## Wall models

After applying the patches, run these commands from the review branch checkout to install the optional models in the preview created above. The destination is ignored by the application repository.

```sh
mkdir -p ../omnidex-preview/static/build/flybys
cp -n models/flybys/*.glb ../omnidex-preview/static/build/flybys/
```

[Meshy](https://www.meshy.ai/) generated these six original miniatures from generic descriptions. Their embedded textures are reduced for the tablet. The dart has a straightened grip and narrower flights. The animation code is in patch 37.

| Model | Bytes |
|---|---:|
| [Flying saucer](models/flybys/ufo.glb) | 244,200 |
| [Kraken](models/flybys/kraken.glb) | 349,624 |
| [Steam locomotive](models/flybys/loco.glb) | 417,664 |
| [Radio dart](models/flybys/dart.glb) | 243,108 |
| [Biplane](models/flybys/biplane.glb) | 351,864 |
| [Flying pig](models/flybys/pig.glb) | 317,288 |

## Patch index

| Order | Change |
|---|---|
| [01](patches/0001-1b77aa4.patch) | Stage the two pixel welcomes with original scenery and frame Quest dialogue |
| [02](patches/0002-184a74d.patch) | Spotlight the next stop and separate captions from 3D scenery |
| [03](patches/0003-761b5b6.patch) | Raise wall navigation contrast and tint shelves by subject |
| [04](patches/0004-358fdcc.patch) | Keep portrait game overrides in the wall stylesheet and qualify every selector |
| [05](patches/0005-d1f85c2.patch) | Give Flag Match room and keep the selected player clear of game controls |
| [06](patches/0006-ac63a21.patch) | Count the same friends in the cabinet and its open drawer |
| [07](patches/0007-b5603ba.patch) | Keep Start available under a moonlit sky until the first 3D title frame or fallback |
| [08](patches/0008-eeaaafd.patch) | Give the tablet clear glass, PixelLab keys, game badges and heading-aware vehicle icons |
| [09](patches/0009-3df96b6.patch) | Offer tap-for-help lights on the trail, drawing desk, word cards and 3D food run |
| [10](patches/0010-e8e3bb8.patch) | Frame the field map, kit and study with clearer touch controls and card feedback |
| [11](patches/0011-880183c.patch) | Keep the loading cover across WebGL canvas replacements and clarify the street and thumb controls |
| [12](patches/0012-afdcd38.patch) | Illustrate 67 discovery choices and mark pet goals without changing the cast |
| [13](patches/0013-9fd088f.patch) | Replace only the WebGL canvas and keep a timed-out scene visually stable |
| [14](patches/0014-1dd7298.patch) | Cover a graphics quality change until its Meshy models are ready |
| [15](patches/0015-07357f9.patch) | Warm lighter models while the current picture keeps playing |
| [16](patches/0016-4cbe50e.patch) | Deal solvable repeating pictures, number bonds and turning paths for the next chapter |
| [17](patches/0017-b5f0c52.patch) | Stage the Meshy moving crew on two 3D blocks and furnish the puzzle rooms |
| [18](patches/0018-f567a3e.patch) | Unlock an endless neighborhood run after every house and raid has a star |
| [19](patches/0019-341f016.patch) | Map reachable yards, hedge cover, sight lines and picture trails |
| [20](patches/0020-791d031.patch) | Follow Vinny through 3D lawns with one-finger steering and porch shortcuts |
| [21](patches/0021-e93af92.patch) | Keep the hedge marker below the neighboring picture pad |
| [22](patches/0022-0e36429.patch) | Let the fox collect Vinny’s bag and run deliveries on foot |
| [23](patches/0023-e8135da.patch) | Check fox handoffs, queued calls and both neighborhood routes |
| [24](patches/0024-f0c4eb8.patch) | Add PixelLab sprites for discoveries, the holidays and game badges |
| [25](patches/0025-9800561.patch) | Polish the wall controls, light the scanner lens and distinguish empty fleets |
| [26](patches/0026-725ae1f.patch) | Fit the glowing nose and two harness lines to the animated reindeer |
| [27](patches/0027-6d36b39.patch) | Show the aircraft or boats that each empty collection can hold |
| [28](patches/0028-7210cea.patch) | Draw a matching sleigh for the tracker map and low-power screens |
| [29](patches/0029-08c9aa1.patch) | Give all 39 QuizDex achievements matching sprites and distinct earned states |
| [30](patches/0030-0ec66b6.patch) | Give the sleigh a winter sky and illustrate the four tracker readings |
| [31](patches/0031-3cdc51a.patch) | Decorate the Advent doors and distinguish weekends and days off |
| [32](patches/0032-7832990.patch) | Illustrate the Dex tools and make collection, station and forecast panels easier to read |
| [33](patches/0033-ef439bf.patch) | Give the nine reindeer a natural flying stride and separate the pairs in both directions |
| [34](patches/0034-f8fe3ec.patch) | Illustrate eight specific achievements and match the trophy tabs to the shelf |
| [35](patches/0035-dd5d52d.patch) | Enlarge quiz choices and carry pixel stars through rounds and results |
| [36](patches/0036-47d4611.patch) | Keep tablet overrides in the wall sheet and share only animation definitions and the default hint |
| [37](patches/0037-a4fc9af.patch) | Animate six wall surprises with optional private 3D toys and static reduced motion |
| [38](patches/0038-b0c3e40.patch) | Open the neighborhood at 25 best campaign stars including improved replays |
| [39](patches/0039-3b804fa.patch) | Give the pixel professor speaking frames in the study and on the trail |
| [40](patches/0040-62bbdec.patch) | Turn the discovery into candid photographs, trail footage and a readable newspaper |
