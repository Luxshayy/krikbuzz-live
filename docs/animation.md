# Match animations: brief and design

This is the working version of the animation brief. It keeps the intent (watch every ball unfold, natural over flashy, never contradict the data) and settles the points the first version left open or got wrong.

## What changed from the first brief, and why

| First brief | Now | Why |
|---|---|---|
| Slow the simulator to one ball every 10 s | `demo` stays at 2.25 s. A second match that never stops, `feature`, runs at 10 s with 18 s between overs, and is the one the home page opens | The assessment tests `demo` for a ball at least every 3 s. Both can't be true of one match |
| One presentation length | Full cut for paced matches, short cut for `demo` (no run-up, faster running). The browser picks from the time between real balls | A 5 s animation can't fit in 2.25 s, and speeding it up looks frantic |
| Use the event data for shot details, never invent them | The simulator now decides and stores how a ball was played (`play`) and whether it was a free hit | The event said "4 runs" but not where or how. Without this, every four would be identical or made up |
| Show LBW "not out" | Only for a dot ball the simulator recorded as hitting the pad | An appeal needs something in the data behind it |
| Hit wicket | Added to the scoring engine as a real dismissal | It could be animated but never happened |
| Prefer SVG | One canvas for the scene, HTML for words and buttons | Everything is redrawn in one perspective, sorted by depth, on every frame. In SVG that is about 200 attribute changes a frame. Canvas also creates no DOM nodes to leak |
| Thirteen components | Pure timelines, a painter and a controller; one React component | Timelines that are functions of time can be tested, replayed, skipped and inspected at any moment |

## Rules

1. The stored ball decides. The scene is built from `wicket.type`, `boundary`, `kind`, `runs` and `play`. A ball without `play` (stored before this change) gets a plain version.
2. The server never waits for a browser. Pacing is set by the simulator alone.
3. The score on screen changes when the outcome is clear in the scene. Skip, a hidden tab, reduced motion or a failure shows the true score at once.
4. At most one ball is waiting. If two are, the older ones go straight into the feed and the newest plays.
5. Balls that were bowled before you connected are never animated.

## The scene

One fixed viewpoint: behind the striker's stumps, looking down the pitch. Stumps and bails are in the foreground, where a wicket matters most. The ball comes towards you, and shots travel away, so a six really does shrink into the stand.

Everything has a position in metres and goes through one perspective projection. The camera only makes one slow move per ball: wider to follow a shot, or closer to a decision.

Colours come from the app: midnight sky, deep green outfield, straw pitch, chalk lines, team colours for kits. The one bold accent is real: LED stumps and bails that light red when broken.

## Ball fields added (both optional, old clients ignore them)

- `play: { contact, angle?, air? }`. `contact` is `hit`, `blocked`, `missed`, `left` or `pad`. `angle` is degrees from straight, positive to the off side, 180 for behind the wicket.
- `freeHit: true` when this ball was a free hit.
