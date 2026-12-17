# Further (version 3)

A first-person game about a mother mexican long-nosed bat. You are helping this mother bat get further.

## Play it
- **Easiest:** double-click `further.html`. It needs an internet connection the first time (the 3D engine loads from the web).
- **From the folder:** run `python3 -m http.server 8000` here, then open http://localhost:8000.

## What is in it
- **Title, then two questions** (feelings about bats, how much you would help).
- **Meet her:** her photo in the middle. Press **Scan** at her side, then rub the scanner over her. Wherever it passes stays revealed as an x-ray (bones, long snout, wing fingers). Uncover her belly and you find a curled pup: "Oh! She's pregnant." Nothing before this tells you.
- **The map** starts as a pencil sketch, and the real bat (cut out of the photo, wings beating) flies the route. Where she flies and pollinates, it fills in with colour and terrain. Roosts are glowing halos, not pins. A short guide walks through the map the first time.
- **Each night opens with a still, dark view from the entrance** while she says the goal in her own words. The maze is never shown in advance.
- **Each night is a dark maze in first person, with real dead ends.** Click, tap or press Space to echo: for a moment the rock around her lights up, then it is dark again. The 2 or 3 flowering agave hide in side alcoves off the main route. When an echo reaches one a few turns away, it comes back sweet: a warm chime, a coral shimmer on the flowers, and a marker. Close by, gold scent drifts out of the side passage. Drinking puts pollen on her face; the next flowering agave she visits is pollinated and starts setting seed. The way out stays closed until enough agave are pollinated. The compass points straight at its target, not along the path.
- **A guided tour on the first night** highlights each part of the screen in turn: steer, echo, scent trail, goal, pollen, energy, echo map and dawn ring, distance marker. "Guide" replays it any time.
- **Six stops:** Cueva de Oztuyehualco (cave and dry forest), Aguacatitla (canyon), Sierra La Mojonera (planted scrub, then an old mine to rest in), Sierra Madre Oriental (cut stalks), West Texas and Chihuahua (bright lights), the northern edge (grassland, then the nursery cave). Then the flight home and the summary.
- **Her pup, without words:** a small x-ray badge shows the pup growing inside her, night by night, its heart beating; it glows warm when she drinks, and you hear its fast little heartbeat. She grows heavier: slower, deeper wingbeats. Her own heartbeat races when she is in a bright light, out of energy or hitting rock; she flinches when she hits a wall; the world loses colour when she is exhausted.
- **The birth, at the last stop:** after the last feed, the nursery cave, with mothers hanging together. The screen goes dark: her heartbeat, then a faster, smaller one. Her newborn, wrapped in its wings. A few weeks later, the pup flies ahead of her out of the cave; when you echo, it calls back, and when she bumps a wall it turns back to her. On the map, the two of them fly home together.
- **Help the route:** seeds earned buy changes (plant young agave, ask a farm to let agave flower, dim lights, hang a feeder, keep a cave quiet). White-nose syndrome is mentioned with the quiet cave.
- **Feedback and End game** are on every screen.

## Collecting answers
See `apps-script/SETUP.md`. Answers go to a private Google Sheet you own. The columns changed from the earlier version, so use a new Sheet.

## Editing
- Words, levels and shop items: `js/config.js`
- After any change, run `python3 build_single.py` to rebuild `further.html`.

## Version 3.3
- **Seven nights.** The sixth ends with the birth in the nursery cave; the seventh, "Out, together", is flying out with her pup. Failing the seventh never replays the birth.
- **The stakes rise every night:** she starts more tired, is heavier and slower, burns energy faster, and gets a little less from each flower. Every fresh hit on rock costs energy, more each night (sliding along a wall does not count as a new hit).
- **Help during the night, paid with seeds** (the game pauses and asks; Enter to give, Esc for not now):
  - low on energy outdoors: let an agave flower here (a farmer leaves one stalk uncut),
  - in a bright light: ask for it to be switched off,
  - Cut stalks night: there are no flowers. She says so; pay farmers to let stalks bloom, or settle for the one the cutters missed,
  - nursery cave: white-nose fungus. Treat her, or she burns energy fast to stay warm.
- **Her pup** grows through the last night, flies smoothly two metres ahead, answers echoes, and tires. Press C to carry her: she rests, her mother tires faster.
- **After every night:** what you gave tonight, and the seeds given so far. The summary lists everything.
- **Answers sheet:** one row per player in a "Players" tab, made as soon as they open the game (see `apps-script/SETUP.md`). Add `?nosend` to the address to test without sending anything.
