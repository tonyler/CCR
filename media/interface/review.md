# Today's phone screens: what gets in the way

Real page and real controls from `main`, laid over pictures the game drew. Most important first. The art style stays as it is. Sizes are in screen points. A comfortable button is at least 48.

| | | |
| --- | --- | --- |
| ![Boss fight](today/boss.jpg) | ![Start of the game](today/start.jpg) | ![Bonfire](today/bonfire.jpg) |
| 1. Boss fight, 412x915 | 2 to 4 and 6. Start, 412x915 | 5. Bonfire, 412x915 |

1. **The boss's name and the place name print over each other.** Running from the forge gate to the Warden, both were on screen together for 1.5 seconds. Neither can be read, just as the hardest fight starts.
2. **Nothing points the way.** The goal says "east" and "36 m", but the only direction is a gold dot on a map 96 wide. The code still has the style for a gold arrow, but the arrow is gone from the page.
3. **Kael's advice disappears after 4.6 seconds**, read or not. Signs get 5.5. Several lines come in the middle of a fight, when nobody is reading.
4. **Running out of stamina is easy to miss.** Roll or Attack does nothing, and the only sign is a 0.35 second tint on an almost empty bar, 4 high, in the opposite corner from the thumb. Sprint and block will make this happen far more often.
5. **"Rest at bonfire" is 34 high,** the smallest button in play, and sits 14 above Flask. A miss can waste a flask.
6. **Small text.** "MAP" is 10, "KAEL" 11, the speaker's name 12, the hero's name, the place subtitle and the button words 13.
7. **On a small phone the message box starts just below the hero's feet** and hides whoever comes from below. The hero stays clear. See the first picture below.
8. **A gamepad cannot open the map** or choose a destination.
9. **The map repeats itself.** The places are named on the map in tiny letters, then again as eleven buttons of uneven width that are slow to scan.
10. **Held sideways, the place name covers the ground right in front of the hero.** See the last picture.

| | |
| --- | --- |
| ![Small phone](today/small.jpg) | ![Map](today/map.jpg) |
| 7. 360x740 | 9. Map, 412x915 |

![Sideways](today/landscape.jpg)

10\. 915x412

**What works and stays:** no button covers the hero at any of these sizes. Attack and Roll are big and well placed. The stick jumps to the thumb. The map pauses the game.

**How this was checked:** the world behind the controls in the boss and sideways pictures is an older picture from `media/`, enlarged for the boss. In the boss picture the place name was called up again to photograph it. The 1.5 seconds came from a separate run without that. Not checked on a real phone or with a real gamepad.
