# Interface: phone controls and menus

**Status: proposal.** Nothing here is in the game yet. [Clickable concept](../media/interface/index.html). [Review of today's screens](../media/interface/review.md).

Main target: a phone held upright, 412x915 and 360x740. Every distance below is in screen points from the nearest edge. The thumb controls keep the same places on both sizes and held sideways.

## Fighting

Attack, Roll and the stick stay exactly where they are today. Flask moves outward to make room for Block.

| Control | Size | Place | Use |
| --- | --- | --- | --- |
| Stick | 124 | left 22, bottom 26, and it still jumps to the thumb | Move |
| Attack | 82 | right 92, bottom 26 | Tap |
| Roll and sprint | 66 | right 20, bottom 88 | Press: roll at once. Keep holding: the roll runs on into a sprint. |
| Block and parry | 66 | right 96, bottom 120 | Press just before a hit: parry. Hold: block |
| Flask | 54 | right 19, bottom 167 | Tap |
| Context button | 48 high | centred, bottom 236 | Rest, open, read, talk, pick up, leave |

- **What the thumbs do together.** The left thumb only moves. The right thumb does one thing at a time: hold Roll to run, slide to Block, hop to Attack after a parry. No action needs a third finger, and the stick works during all of them.
- **Why sprint shares Roll.** It adds no button, and the roll still starts on press, so dodging gets no delay. The cost: every sprint begins with a roll and pays for one. If that feels wrong in play, a separate 52 Sprint button fits at right 19, bottom 24.
- **Parry feedback.** The Block button gets a bright ring for as long as a press would parry. Combat sets the timing.
- **Empty stamina.** The bar turns red, the button you pressed blinks red under the thumb, and a sprint or block ends by itself.

## Top of the screen

- **Left:** health and stamina. No name and no portrait. Kael's bar appears only when Kael is hurt.
- **Below it:** the goal on one line, with a gold arrow that turns towards it and the distance.
- **Right:** the small map, 88 wide, and a Bag button (88x48) under it. Held sideways, Bag sits left of the map.
- **Boss bar:** under the goal. A place name waits until the boss bar is gone, so they never print over each other.
- **Kael's short remarks** move up under the goal (under the boss bar in a boss fight). Anything important waits for a tap instead, outside a fight.
- Text is at least 14. Anything to read in a sentence is 16 to 18.

| Appears only | When |
| --- | --- |
| Context button | Something is in reach. One at a time, nearest first |
| Block | The equipped set can block |
| Kael's bar | Kael is hurt |
| Gesture, "Hidden" and the number on Bag | In the Dark Zone |

## Bag and equipment

A panel from the bottom over a darkened game, which pauses in solo play. Equipped things first, then the rest, in rows 52 high. Tapping an item shows what gets better or worse, in words and arrows, not colour alone. "Use this" and "Close" sit at the thumbs.

## Sequence 1: getting your gear

**Proposal, mockups only.** The panel is drawn over the running village, in daylight with the current characters: [412x915](../media/interface/gear/phone-412.jpg), [360x740](../media/interface/gear/phone-360.jpg). This first lesson is smaller than the full bag above.

| Step | The player sees | The player does |
| --- | --- | --- |
| 1 | At home, one button: "Take gear" | One tap takes all three items |
| 2 | Bag appears for the first time, top right, glowing, with "3". "New gear is in your bag. Open it." | Taps Bag |
| 3 | Three empty slots, three items. The next one glows | Taps each item. One tap equips, no second confirm |
| 4 | Filled slots and the two friends wearing the gear | Taps Close |

- Three slots (weapon, shield, armour), as in Story's item list. No flask row, tabs or numbers in this lesson.
- Any order works; the glow moves to the next item. Close stays dim until all three are on. The game is paused.
- The bag is a short bottom panel, so both friends stay in view on 360x740.
- Keyboard: B opens, arrows move, E equips. Gamepad: Menu opens, D-pad moves, A equips.
- Needed from Combat: `items()`, `equipped()`, `equip(id)`. Ids from Story: `road_sword`, `iron_rim_shield`, `padded_coat`.

## Dialogue

The fight buttons go away. The text box waits for a tap, so nobody has to read against a clock. Two choices, each 56 high and full width, sit at the thumbs, and the characters stay visible above. Limits follow Story's `content/check.mjs`.

## Dark Zone

- **The game does not pause.** The bag covers the lower 46% only, so the hero stays visible. While it is open the hero cannot fight.
- **The bag shows only what was found on this run.** Tap a row, then Drop. Equipped gear is locked, as decided.
- **Gesture** (88x48, left 22, bottom 166) opens Hello, Come and Peace. Two taps, left thumb.
- **"Hidden"** shows while a bush covers you and goes away when you are seen.
- No team list, names or health bars for other players. One line on entry: "Your weapon hurts everyone."

## Leaving with loot

"Leave with loot" appears at an exit. One tap starts it and frees both thumbs. A bar fills, with the line "Others nearby can hear you." Moving, attacking or rolling stops it. Afterwards one screen lists what is now yours. Dying lists what was lost. The 5 seconds in the concept are an example.

## Same actions, other devices

Bold means new or changed.

| Action | Phone | Keyboard and mouse | Gamepad |
| --- | --- | --- | --- |
| Move | Stick | WASD, arrows | Left stick |
| Attack | Attack | Click, J | X, RB, RT |
| Roll | Roll | Space, Shift | B |
| Sprint | **Hold Roll** | **Hold Space or Shift** | **Hold B** |
| Block, parry | **Block** | **Right click, K** (K rolls today) | **LB** |
| Flask | Flask | F, Q | Y |
| Use, talk, leave | Context button | E, Enter | A |
| Map | Small map | M, Tab | **View** (none today) |
| Bag | **Bag** | **B, I** | **Menu** |
| Hello, Come, Peace | **Gesture** | **1, 2, 3** | **D-pad left, up, right** (Dark Zone only) |
| Choose, move in lists | Tap | **Arrows and E, or 1 and 2** | **D-pad or stick, A** |
| Drop | **Drop** | **X** | **X** (in the bag) |
| Close, back | Close | Esc | **B** |

## Left out

Quick slots, a target lock, a chat, a team list, damage numbers for other players, a separate parry button, item icons (no art exists), and anything for XP or skill trees (undecided).

## Closer view

In the concept, the planned 15% zoom does not push the hero under a button upright (412x915, 360x740) or sideways. It shows about 13% less to each side, so an archer can shoot from outside the picture sooner.

## Open for the owner

1. Sprint by holding Roll (recommended), or its own button?
2. Does a shield need both hands?
