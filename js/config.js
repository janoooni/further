// Everything a designer may want to change lives here: words, levels, shop, questions.

// Paste your Google Apps Script web app URL here (see apps-script/SETUP.md).
// While it is empty, answers wait safely on the player's device.
export const SHEET_URL = 'https://script.google.com/macros/s/AKfycbySgTo_1e5oeGKMP3hHAaseGIZdZPBFypo78ItBjWl8s3QTciP7Gf2UYXFSW8RYN6Et/exec';

export const SPECIES = 'mexican long-nosed bat';

// The photo of her used on the scan screen. build_single.py inlines it for the one-file version.
export const PHOTOS = {
  bat: 'assets/bat_flight_photo.jpeg',
};

// UI colours: one system for every screen.
export const UI = {
  energy: '#EE6159', pollen: '#F2B544', echo: '#9CD3FF', seed: '#C9B48A', ok: '#8FD19E',
};

// Stops on the route north. Roosts appear on the map as soft halos, never pins.
export const STOPS = [
  { id: 's1', name: 'Cueva de Oztuyehualco', region: 'Morelos, Mexico', lat: 18.99, lon: -99.10, land: 'Cave and dry forest', icon: 'cave' },
  { id: 's2', name: 'Aguacatitla', region: 'Hidalgo, Mexico', lat: 20.25, lon: -98.55, land: 'Deep river canyon', icon: 'canyon' },
  { id: 's3', name: 'Sierra La Mojonera', region: 'San Luis Potosí, Mexico', lat: 24.15, lon: -100.94, land: 'Desert scrub and an old mine to rest in', icon: 'mine' },
  { id: 's4', name: 'Sierra Madre Oriental', region: 'Nuevo León and Coahuila', lat: 25.6, lon: -100.3, land: 'Pine mountains', icon: 'pine' },
  { id: 's5', name: 'West Texas and Chihuahua', region: 'Big Bend country', lat: 29.25, lon: -103.30, land: 'Desert below, mountains above', icon: 'cactus' },
  { id: 's6', name: 'The northern edge', region: 'New Mexico and Arizona', lat: 32.2, lon: -108.9, land: 'Open grassland and a warm nursery cave', icon: 'grass' },
];

// Each level: an opening scene in her voice, then one or two first-person mazes.
// bloom: flowering agave in the maze (rare). need: how many to pollinate. cut: stalks cut before blooming.
export const LEVELS = [
  {
    id: 'l1', stop: 0, title: 'Leaving the roost', dawn: 420, tour: true,
    intro: [
      'Dusk. My cave is dark, but my calls show me the walls.',
      'My pup is growing inside me. We have a long way to go north.',
      'Outside, only a few agave are in flower. When my echo comes back sweet, one is close.',
    ],
    sections: [
      { biome: 'cave', maze: { cols: 6, rows: 3, seed: 11, pathRange: [7, 12], braid: 0.12 }, goal: 'exit', exitLabel: 'Way out' },
      { biome: 'dryforest', maze: { cols: 6, rows: 4, seed: 12, pathRange: [8, 14], braid: 0.12 }, bloom: 2, need: 1, rosettes: 5, exitLabel: 'Way north' },
    ],
  },
  {
    id: 'l2', stop: 1, title: 'The canyon', dawn: 400,
    intro: [
      'A deep canyon. The walls throw my calls back to me.',
      'I am eating for two now. An agave flowers only once, after many years.',
      'They hide in side passages. Some ways lead nowhere.',
    ],
    sections: [
      { biome: 'canyon', maze: { cols: 7, rows: 5, seed: 23, pathRange: [10, 18], braid: 0.12 }, bloom: 3, need: 2, rosettes: 7, exitLabel: 'Way north' },
    ],
  },
  {
    id: 'l3', stop: 2, title: 'A safe roost', dawn: 460,
    intro: [
      'I am heavier now. I need a quiet place to rest.',
      'This land was bare. People are planting agave again.',
      'Feed first. Then find the old mine.',
    ],
    sections: [
      { biome: 'scrub', maze: { cols: 7, rows: 4, seed: 31, pathRange: [9, 16], braid: 0.12 }, bloom: 3, need: 2, rosettes: 9, exitLabel: 'Old mine' },
      { biome: 'mine', maze: { cols: 6, rows: 4, seed: 37, pathRange: [8, 14], braid: 0.12 }, goal: 'exit', exitLabel: 'The roost', roost: true },
    ],
  },
  {
    id: 'l4', stop: 3, title: 'Cut stalks', dawn: 420,
    intro: [
      'I can feel my pup move.',
      'In these hills, many flower stalks were cut before they could bloom.',
      'Every open flower counts tonight.',
    ],
    sections: [
      { biome: 'sierra', maze: { cols: 8, rows: 5, seed: 41, pathRange: [11, 20], braid: 0.12 }, bloom: 0, cut: 6, need: 2, rosettes: 6, exitLabel: 'Way north', crisis: true },
    ],
  },
  {
    id: 'l5', stop: 4, title: 'Lights in the desert', dawn: 440,
    intro: [
      'Desert below, mountains above.',
      'Bright lights stay on all night here. My pup is almost ready.',
      'I keep to the dark, and listen for flowers.',
    ],
    sections: [
      { biome: 'desert', maze: { cols: 9, rows: 5, seed: 53, pathRange: [12, 22], braid: 0.12 }, bloom: 3, need: 2, rosettes: 6, lights: 4, exitLabel: 'Way north' },
    ],
  },
  {
    id: 'l6', stop: 5, title: 'Where pups are born', dawn: 380,
    intro: [
      'The northern edge of our route. A warm cave is waiting, full of mothers.',
      'My pup will be born there. Soon.',
      'One last feed. Then the cave.',
    ],
    sections: [
      { biome: 'grassland', maze: { cols: 9, rows: 5, seed: 61, pathRange: [12, 22], braid: 0.12 }, bloom: 3, need: 2, rosettes: 6, exitLabel: 'The nursery cave' },
      { biome: 'cave', maze: { cols: 7, rows: 4, seed: 65, pathRange: [9, 15], braid: 0.12 }, goal: 'exit', exitLabel: 'The mothers', roost: true, fungus: true },
    ],
    // after she reaches the mothers: the birth, then dawn
    birth: { biome: 'cave', maze: { cols: 3, rows: 2, seed: 67, pathRange: [2, 4], braid: 0 }, goal: 'exit', birth: true, pup: true },
  },
  {
    id: 'l7', stop: 5, title: 'Out, together', dawn: 420,
    intro: [
      'A few weeks later. My pup can fly.',
      'Tonight she leaves the nursery cave with me for the first time.',
      'She is still learning. I can carry her, but she is heavy.',
    ],
    sections: [
      { biome: 'cave', maze: { cols: 7, rows: 4, seed: 71, pathRange: [9, 15], braid: 0.12 }, goal: 'exit', exitLabel: 'Out, together', pup: true },
      { biome: 'grassland', maze: { cols: 8, rows: 5, seed: 73, pathRange: [11, 20], braid: 0.12 }, bloom: 3, need: 2, rosettes: 6, exitLabel: 'Late summer', pup: true },
    ],
  },
];

export const ENDING = [
  'Late summer. My pup and I fly south together.',
  'Agave gives life to bats.',
  'Bats give life to agave landscapes.',
];

export const EARN = { pollinate: 3, feed: 1, night: 2, rested: 1 };

// Help during the night, paid with seeds. Each one is something people really do for these bats.
export const HELP = {
  bloom: { cost: 4, icon: 'agave', title: 'She is running out of energy.', name: 'Let an agave flower here', effect: 'A farmer leaves one stalk uncut, so it can bloom. She can drink.', done: 'An agave left to flower' },
  farm: { cost: 5, icon: 'agave', title: 'My flowers are gone.', voice: 'People cut the stalks before they can bloom, to make their drinks.', name: 'Pay farmers to let stalks flower', effect: 'A few stalks in these hills are left to bloom.', done: 'Stalks left to bloom' },
  light: { cost: 3, icon: 'lamp', title: 'This light burns her eyes.', name: 'Ask for this light to be switched off', effect: 'Dark nights help bats find food.', done: 'A light switched off' },
  treat: { cost: 5, icon: 'heal', title: 'White fuzz on her nose and wings.', voice: 'It is the fungus that causes white-nose syndrome. I am so cold.', name: 'Treat her', effect: 'Bat scientists use UV light and a helpful spray to fight the fungus.', done: 'Treated for white-nose syndrome' },
};

// Help the route. Effects are honest: planted agave takes years to bloom.
export const SHOP = [
  { id: 'plant_agave', icon: 'sprout', cost: 6, name: 'Plant young agave', effect: 'Heals more of the map. They will bloom in years to come.' },
  { id: 'leave_field', icon: 'agave', cost: 8, name: 'Ask a farm to let agave flower', effect: 'Fewer cut stalks in the Sierra Madre.' },
  { id: 'dim_lights', icon: 'lamp', cost: 6, name: 'Dim the night lights', effect: 'Fewer bright lights in the desert.' },
  { id: 'hang_feeder', icon: 'feeder', cost: 5, name: 'Hang a night feeder', effect: 'A feeder to rest at in the desert and grassland.' },
  { id: 'quiet_cave', icon: 'cave', cost: 8, name: 'Keep a cave quiet', effect: 'She tires less in the old mine. Quiet caves help all bats, including those that can get white-nose syndrome in winter.' },
];

const FEEL = ['Curious', 'Warm', 'Unsure', 'Scared', 'Neutral', 'Protective', 'Creeped out', 'Hopeful'];
export const SURVEY = {
  pre: [
    { id: 'feelings', text: 'Bats make me feel…', type: 'words', max: 3, options: FEEL },
    { id: 'help', text: 'How much would you do to help a bat like her?', type: 'slider', lo: 'Nothing right now', hi: 'A lot' },
  ],
  post: [
    { id: 'feelings', text: 'Bats make me feel…', type: 'words', max: 3, options: FEEL },
    { id: 'help', text: 'How much would you do to help a bat like her?', type: 'slider', lo: 'Nothing right now', hi: 'A lot' },
    { id: 'give', text: 'Would you give something for her well-being?', type: 'choice', options: ['Tell someone', 'Give time', 'Give money', 'Not now'] },
    { id: 'takeaway', text: 'What surprised you most?', type: 'text', optional: true },
  ],
};

export const LOG_COLUMNS = [
  'session_id', 'started_at', 'updated_at', 'played_till', 'levels_finished', 'time_per_level_json',
  'retries_total', 'pollinated_total', 'seeds_earned', 'seeds_spent', 'seeds_given', 'help_bought', 'shop_items_json',
  'found_pup_on_scan', 'tour_finished',
  'pre_feelings', 'pre_help', 'pre_skipped', 'post_feelings', 'post_help', 'post_give', 'post_takeaway',
  'ended_early', 'last_screen', 'device_type', 'reduced_motion', 'app_mode',
];
