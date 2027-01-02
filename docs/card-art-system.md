# The Agentic Arena collection

![Eight cards rendered with the full inspection component](collection.jpg)

The preview uses the same React Face component as the game. Open **Starter deck · Edit** and select an illustration to read the card, move through the filtered collection, or compare a potential swap. **Test hand** uses the real opening deal with the unsaved deck.

| Card detail on a phone | A trap response in the campaign |
| --- | --- |
| ![Legendary specialist](card-detail.jpg) | ![Three face-up agents, two traps and a chain prompt](mastery-board.jpg) |

## Reading a card

Enamel identifies the play class. A numbered seal marks monster level, the lower plate shows attack, tribute requirement and defense, and the stones indicate rarity. On the field, only the active attack or defense value remains. The full view keeps rules as live browser text. Epic and Legendary cards have a short foil reflection that honors reduced motion.

## Illustration sources

The catalog maps 1,200 IDs to 1,200 separate image cells. The 57 new WebP sheets contain 1,140 generated fantasy illustrations. Three existing sheets contribute 20 commanders, 20 arenas and 20 relics. The artwork interprets the divisions as fantasy factions. Related cards can share subjects and poses. No card needs a color shift or lettering to give it a separate image.

Each array in [plates.js](../plates.js) is a sheet in reading order. Each cell is roughly 280 pixels square. The painting assigned to a card stays fixed across saves, deck edits and catalog reordering. The game downloads about 40 MiB on first offline installation. The legacy vector renderer is used by the older contact-sheet script, separate from the live images.

## Checks

- The Node audit rejects ID collisions, duplicate image coordinates, missing files and duplicate sheet content.
- The Chromium frame test mounts all 1,200 cards at four sizes, reloads offline, checks the image boundaries and compares fingerprints of the unlabelled interior crops. One original relic row ends at pixel 811 and has a matching crop correction.
- The browser sweep visits all 50 catalog pages at 320 × 568. It exercises navigation, comparisons, swaps, undo, saves and offline play.
- [Mobile duel evidence](competitive.md) covers automated matches on emulated screens. Different pixels do not establish that every picture is a good interpretation of its card name.
