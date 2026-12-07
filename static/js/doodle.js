/* OmniDex doodle.js — Doodle Bug, QuizDex's drawing game, and its gallery.
 *
 * A shape is on the sheet (a circle, a squiggle, a heart) and the player is asked to make a
 * thing out of it ("turn this circle into a pig"). They draw with a finger, and stick on what a
 * living thing wants: eyes, a mouth, a nose, arms, legs. Then the drawing comes alive: it
 * trots, swims, waddles or dances about the sheet, blinks, talks, waves and walks, and says its
 * line. Then it is judged, by a model that looks at the picture when the box has one
 * (doodle.py), by the game's own meter when it has not. One to four players take turns at the
 * same thing, and the best drawing of the round wins it. Every doodle that came alive is kept
 * in the gallery, where it goes on living.
 *
 * A drawing is kept as the lines that were drawn, not as a picture: that is what lets it move.
 * Everything is measured on a sheet 100 wide and 100 tall.
 *
 *   drawing = { start: [line…], lines: [line…], eyes: [[x, y]…], parts: [part…] }
 *   line = { color, width, pts: [[x, y]…] }
 *   part = { kind: 'mouth' | 'nose' | 'arm' | 'leg', at: [x, y], to: [x, y] (the hand, the foot), color }
 */
const Doodle = (function () {
  'use strict';

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const ring = (cx, cy, rx, ry, from, to) => Array.from({ length: 41 }, (_, i) => {
    const a = ((from || 0) + ((to === undefined ? 360 : to) - (from || 0)) * i / 40) * Math.PI / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });

  // ---- the shapes a doodle starts from: [what it is called, its lines] -------------------
  const SHAPES = {
    circle: ['a circle', [ring(50, 54, 21, 21)]],
    oval: ['an oval', [ring(50, 56, 29, 16)]],
    square: ['a square', [[[31, 36], [69, 36], [69, 74], [31, 74], [31, 36]]]],
    triangle: ['a triangle', [[[50, 28], [75, 73], [25, 73], [50, 28]]]],
    squiggle: ['a squiggly line', [Array.from({ length: 41 }, (_, i) => [18 + i * 1.6, 56 + 9 * Math.sin(i / 3.4)])]],
    zigzag: ['a zigzag line', [[[16, 62], [28, 44], [40, 62], [52, 44], [64, 62], [76, 44], [86, 60]]]],
    dome: ['half a circle', [ring(50, 66, 26, 26, 180, 360).concat([[24, 66]])]],
    twins: ['two circles', [ring(35, 58, 12, 12), ring(65, 58, 12, 12)]],
    spiral: ['a spiral', [Array.from({ length: 61 }, (_, i) => { const a = i / 60 * 5 * Math.PI, r = 2 + i * 0.3; return [50 + r * Math.cos(a), 56 + r * Math.sin(a)]; })]],
    cloud: ['a bumpy cloud', [ring(36, 58, 11, 9, 100, 290).concat(ring(47, 47, 11, 9, 190, 350), ring(62, 50, 10, 9, 230, 400), ring(60, 63, 12, 8, 330, 520), ring(44, 66, 10, 7, 20, 170))]],
    line: ['a straight line', [[[16, 64], [84, 64]]]],
    heart: ['a heart', [Array.from({ length: 49 }, (_, i) => { const a = i / 48 * 2 * Math.PI; return [50 + 1.4 * 16 * Math.sin(a) ** 3, 53 - 1.4 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })]],
    star: ['a star', [Array.from({ length: 11 }, (_, i) => { const a = (-90 + i * 36) * Math.PI / 180, r = i % 2 ? 11 : 27; return [50 + r * Math.cos(a), 57 + r * Math.sin(a)]; })]],
    diamond: ['a diamond', [[[50, 28], [72, 55], [50, 82], [28, 55], [50, 28]]]],
    drop: ['a drop', [[[50, 26]].concat(ring(50, 62, 17, 17, -38, 218), [[50, 26]])]],
    moon: ['a moon shape', [ring(48, 55, 25, 25, 55, 305).concat(ring(64, 55, 20.6, 20.6, 265.3, 94.7))]],
    egg: ['an egg shape', [Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return [50 + (18 - 4.5 * Math.max(0, -Math.sin(a))) * Math.cos(a), 57 + 25 * Math.sin(a)]; })]],
    arch: ['an arch', [[[28, 80], [28, 52]].concat(ring(50, 52, 22, 22, 180, 360), [[72, 80]])]],
    eight: ['a number eight', [ring(50, 41, 11, 11, 90, 450), ring(50, 67, 15, 15, -90, 270)]],
    stairs: ['some steps', [[[18, 78], [34, 78], [34, 66], [50, 66], [50, 54], [66, 54], [66, 42], [82, 42]]]],
  };

  // ---- what to make of each: [the thing, its picture, how it moves, what it says] --------
  // The first six of each row are the easiest, for the youngest players.
  const IDEAS = {
    circle: [['a pig', '🐷', 'trot', 'Oink! Oink!'], ['a cat', '🐱', 'trot', 'Meow!'], ['the sun', '☀️', 'shine', ''], ['a ladybug', '🐞', 'trot', ''], ['a lion', '🦁', 'trot', 'Roar!'], ['a bear', '🐻', 'stomp', 'Grrr!'],
             ['a balloon', '🎈', 'float', ''], ['a clock', '🕒', 'shine', 'Tick, tock!'], ['an owl', '🦉', 'fly', 'Hoo! Hoo!'], ['a panda', '🐼', 'waddle', ''], ['a spider', '🕷️', 'trot', ''], ['a pizza', '🍕', 'spin', 'Yum!'],
             ['an octopus', '🐙', 'swim', 'Blub!'], ['a puffer fish', '🐡', 'swim', 'Puff!'], ['a planet', '🪐', 'spin', '']],
    oval: [['a fish', '🐟', 'swim', 'Blub, blub!'], ['a bee', '🐝', 'fly', 'Bzzzz!'], ['a car', '🚗', 'drive', 'Beep, beep!'], ['a mouse', '🐭', 'trot', 'Squeak!'], ['a bird', '🐦', 'fly', 'Tweet!'], ['a turtle', '🐢', 'trot', ''],
           ['a whale', '🐳', 'swim', 'Whoosh!'], ['a rocket', '🚀', 'blast', 'Blast off!'], ['a submarine', '🚢', 'swim', 'Ping!'], ['a hippo', '🦛', 'stomp', ''], ['a racing car', '🏎️', 'zoom', 'Vroom!'], ['a potato', '🥔', 'dance', '']],
    square: [['a robot', '🤖', 'stomp', 'Beep. Boop.'], ['a house', '🏠', 'float', ''], ['a present', '🎁', 'hop', 'Surprise!'], ['a truck', '🚚', 'drive', 'Honk! Honk!'], ['a television', '📺', 'shine', ''], ['a monster', '👾', 'stomp', 'Roar!'],
             ['a castle', '🏰', 'float', ''], ['a bus', '🚌', 'drive', 'Beep, beep!'], ['a dice', '🎲', 'hop', ''], ['a camera', '📷', 'shine', 'Click!'], ['a sandwich', '🥪', 'dance', 'Yum!']],
    triangle: [['a tree', '🌲', 'sway', ''], ['a sailing boat', '⛵', 'swim', 'Ahoy!'], ['a tent', '⛺', 'float', ''], ['a mountain', '⛰️', 'shine', ''], ['a slice of pizza', '🍕', 'dance', 'Yum!'], ['an ice cream cone', '🍦', 'shine', 'Yum!'],
               ['a shark', '🦈', 'swim', 'Chomp!'], ['a rocket', '🚀', 'blast', 'Blast off!'], ['a volcano', '🌋', 'shine', 'Boom!'], ['a dinosaur', '🦖', 'stomp', 'Rawr!'], ['a wizard', '🧙', 'float', 'Abracadabra!'], ['a fox', '🦊', 'trot', 'Yip!']],
    squiggle: [['a snake', '🐍', 'slither', 'Hisss!'], ['a monster', '👾', 'stomp', 'Roar!'], ['a caterpillar', '🐛', 'slither', 'Munch, munch!'], ['a river', '🏞️', 'float', ''], ['a worm', '🪱', 'slither', ''], ['the sea', '🌊', 'swim', 'Splash!'],
               ['a dragon', '🐉', 'fly', 'Roar!'], ['a roller coaster', '🎢', 'shine', 'Wheee!'], ['a sea monster', '🦕', 'swim', 'Splash!'], ['spaghetti', '🍝', 'wiggle', 'Slurp!']],
    zigzag: [['a crown', '👑', 'shine', ''], ['a crocodile', '🐊', 'trot', 'Snap!'], ['a dinosaur', '🦖', 'stomp', 'Rawr!'], ['a monster', '👾', 'stomp', 'Roar!'], ['a dragon', '🐉', 'fly', 'Roar!'], ['a mountain', '⛰️', 'shine', ''],
             ['a hedgehog', '🦔', 'trot', 'Sniff!'], ['a shark', '🦈', 'swim', 'Chomp!'], ['lightning', '⚡', 'shine', 'Zap!'], ['a bat', '🦇', 'fly', 'Squeak!']],
    dome: [['a turtle', '🐢', 'trot', ''], ['a rainbow', '🌈', 'shine', ''], ['an umbrella', '☂️', 'float', ''], ['a ladybug', '🐞', 'trot', ''], ['a snail', '🐌', 'trot', ''], ['a mushroom', '🍄', 'bounce', ''],
           ['a hedgehog', '🦔', 'trot', 'Sniff!'], ['a spaceship', '🛸', 'fly', 'Beep!'], ['a jellyfish', '🎐', 'float', ''], ['an igloo', '🏔️', 'float', 'Brrr!'], ['a whale', '🐳', 'swim', 'Whoosh!']],
    twins: [['a car', '🚗', 'drive', 'Beep, beep!'], ['an owl', '🦉', 'fly', 'Hoo! Hoo!'], ['a frog', '🐸', 'hop', 'Ribbit!'], ['a bicycle', '🚲', 'drive', 'Ring, ring!'], ['a bear', '🐻', 'stomp', 'Grrr!'], ['a mouse', '🐭', 'trot', 'Squeak!'],
            ['a butterfly', '🦋', 'fly', ''], ['a train', '🚂', 'drive', 'Choo! Choo!'], ['a pair of glasses', '👓', 'float', ''], ['a monster truck', '🛻', 'zoom', 'Vroom!']],
    spiral: [['a snail', '🐌', 'trot', ''], ['a lollipop', '🍭', 'spin', 'Yum!'], ['a sheep', '🐑', 'trot', 'Baa!'], ['a flower', '🌸', 'sway', ''], ['a tornado', '🌪️', 'spin', 'Whoosh!'], ['a monster', '👾', 'stomp', 'Roar!'],
             ['a chameleon', '🦎', 'trot', ''], ['a galaxy', '🌌', 'spin', '']],
    cloud: [['a sheep', '🐑', 'trot', 'Baa!'], ['a tree', '🌳', 'sway', ''], ['a flower', '🌸', 'sway', ''], ['a monster', '👾', 'stomp', 'Roar!'], ['a poodle', '🐩', 'trot', 'Woof!'], ['a lion', '🦁', 'trot', 'Roar!'],
            ['a bear', '🐻', 'stomp', 'Grrr!'], ['a ghost', '👻', 'float', 'Boo!'], ['popcorn', '🍿', 'bounce', 'Pop!']],
    line: [['a train', '🚂', 'drive', 'Choo! Choo!'], ['a boat', '⛵', 'swim', 'Ahoy!'], ['a caterpillar', '🐛', 'slither', 'Munch, munch!'], ['a bridge', '🌉', 'float', ''], ['a skateboard', '🛹', 'zoom', 'Wheee!'], ['a snake', '🐍', 'slither', 'Hisss!'],
           ['a bird on a wire', '🐦', 'float', 'Tweet!'], ['a giraffe', '🦒', 'trot', ''], ['a rocket', '🚀', 'blast', 'Blast off!'], ['a tightrope walker', '🤸', 'wiggle', 'Whoa!']],
    heart: [['a butterfly', '🦋', 'fly', ''], ['a strawberry', '🍓', 'bounce', 'Yum!'], ['an apple', '🍎', 'bounce', ''], ['a balloon', '🎈', 'float', ''], ['a bunny', '🐰', 'hop', ''], ['a bird', '🐦', 'fly', 'Tweet!'],
            ['a fox', '🦊', 'trot', 'Yip!'], ['a monster', '👾', 'stomp', 'Roar!'], ['a mouse', '🐭', 'trot', 'Squeak!']],
    star: [['a starfish', '⭐', 'swim', ''], ['a flower', '🌼', 'sway', ''], ['a snowflake', '❄️', 'spin', ''], ['a dancer', '🕺', 'dance', 'Ta-da!'], ['the sun', '☀️', 'shine', ''], ['a wizard', '🧙', 'float', 'Abracadabra!'],
           ['a hedgehog', '🦔', 'trot', 'Sniff!'], ['a monster', '👾', 'stomp', 'Roar!'], ['a spaceman', '🧑‍🚀', 'float', 'Hello, Earth!']],
    diamond: [['a kite', '🪁', 'fly', 'Wheee!'], ['a fish', '🐟', 'swim', 'Blub, blub!'], ['a bird', '🐦', 'fly', 'Tweet!'], ['a ring', '💍', 'shine', ''], ['a bat', '🦇', 'fly', 'Squeak!'], ['a spaceship', '🛸', 'fly', 'Beep!'],
              ['a monster', '👾', 'stomp', 'Roar!'], ['a spinning top', '🪀', 'spin', '']],
    drop: [['a pear', '🍐', 'bounce', ''], ['a mouse', '🐭', 'trot', 'Squeak!'], ['a balloon', '🎈', 'float', ''], ['a bird', '🐦', 'fly', 'Tweet!'], ['a penguin', '🐧', 'waddle', ''], ['a ghost', '👻', 'float', 'Boo!'],
           ['a light bulb', '💡', 'shine', ''], ['a whale', '🐳', 'swim', 'Whoosh!'], ['a hot-air balloon', '🎈', 'float', '']],
    moon: [['a banana', '🍌', 'dance', ''], ['a boat', '⛵', 'swim', 'Ahoy!'], ['the moon', '🌙', 'float', 'Good night!'], ['a slice of melon', '🍉', 'bounce', 'Yum!'], ['a dolphin', '🐬', 'swim', 'Eek, eek!'], ['a smile', '😀', 'shine', 'Ha ha!'],
           ['a croissant', '🥐', 'dance', ''], ['a shrimp', '🦐', 'swim', '']],
    egg: [['a chick', '🐥', 'hop', 'Cheep!'], ['a penguin', '🐧', 'waddle', ''], ['a bunny', '🐰', 'hop', ''], ['an owl', '🦉', 'fly', 'Hoo! Hoo!'], ['a baby dinosaur', '🦕', 'stomp', 'Rawr!'], ['an alien', '👽', 'float', 'Take me to your leader!'],
          ['a mouse', '🐭', 'trot', 'Squeak!'], ['a potato', '🥔', 'dance', '']],
    arch: [['a rainbow', '🌈', 'shine', ''], ['a door', '🚪', 'float', 'Knock, knock!'], ['an elephant', '🐘', 'stomp', ''], ['a jellyfish', '🎐', 'float', ''], ['a bridge', '🌉', 'float', ''], ['a cat', '🐈', 'trot', 'Meow!'],
           ['a magnet', '🧲', 'shine', ''], ['a tunnel', '🚇', 'float', 'Choo! Choo!']],
    eight: [['a snowman', '⛄', 'wiggle', 'Brrr!'], ['a bee', '🐝', 'fly', 'Bzzzz!'], ['a toy bear', '🧸', 'dance', ''], ['an ant', '🐜', 'trot', ''], ['a duck', '🦆', 'waddle', 'Quack!'], ['a guitar', '🎸', 'shine', 'Twang!'],
            ['a peanut', '🥜', 'hop', ''], ['a racing track', '🏁', 'zoom', 'Vroom!']],
    stairs: [['a dinosaur', '🦖', 'stomp', 'Rawr!'], ['a castle', '🏰', 'float', ''], ['a dragon', '🐉', 'fly', 'Roar!'], ['a robot', '🤖', 'stomp', 'Beep. Boop.'], ['a slide', '🛝', 'shine', 'Wheee!'], ['a mountain', '⛰️', 'shine', ''],
             ['a city', '🏙️', 'float', ''], ['a crocodile', '🐊', 'trot', 'Snap!']],
  };
  const PLAIN = ['circle', 'oval', 'square', 'triangle', 'squiggle', 'heart', 'star', 'egg', 'dome', 'twins'];
  /** What a level may be asked for: the youngest get the plainest shapes and the easiest things. */
  function menu(L) {
    const shapes = L <= 5 ? PLAIN : Object.keys(SHAPES);
    return shapes.map(shape => ({ shape, ideas: L <= 5 ? IDEAS[shape].slice(0, 6) : IDEAS[shape] }));
  }

  // ---- the crayons (the sheet is dark; for the judge the drawing is put on white) ---------
  const CRAYONS = ['#f4f6f8', '#FFCB05', '#ff9f43', '#ff5d5d', '#ff7ac6', '#b388ff', '#4dabf7', '#4ade80', '#c08552'];
  const ON_WHITE = { '#f4f6f8': '#22262c', '#FFCB05': '#d99a00', '#4ade80': '#1faa59', '#c9d1d9': '#30363d' };
  const START_INK = '#c9d1d9';
  // what can be stuck on: [its picture on the button, what the button is called]
  const PARTS = { eye: ['👀', 'Eyes'], mouth: ['👄', 'Mouth'], nose: ['👃', 'Nose'], arm: ['💪', 'Arm'], leg: ['🦵', 'Leg'] };

  // ---- how a living drawing moves: a time in seconds gives a shift, a turn and a stretch ---
  const tri = x => 2 * Math.abs(2 * (x - Math.floor(x + 0.5))) - 1;       // a triangle wave, -1 to 1
  const MOVES = {
    trot: t => ({ dx: 13 * Math.sin(t * 0.8), dy: -2.4 * Math.abs(Math.sin(t * 6)), rot: 0.045 * Math.sin(t * 6), sx: 1, sy: 1 - 0.035 * Math.abs(Math.sin(t * 6)), flip: Math.cos(t * 0.8) < 0 }),
    stomp: t => { const s = Math.abs(Math.sin(t * 2.4)); return { dx: 9 * Math.sin(t * 0.45), dy: -5.5 * Math.sqrt(s), rot: 0.03 * Math.sin(t * 2.4), sx: 1 + 0.07 * (1 - s) ** 6, sy: 1 - 0.07 * (1 - s) ** 6, flip: Math.cos(t * 0.45) < 0 }; },
    swim: t => ({ dx: 13 * Math.sin(t * 0.7), dy: 3 * Math.sin(t * 1.7), rot: 0.06 * Math.sin(t * 1.7), sx: 1, sy: 1, flip: Math.cos(t * 0.7) < 0, wave: [1.5, 0.22, 5.5] }),
    fly: t => ({ dx: 14 * Math.sin(t * 0.8), dy: -7 + 6 * Math.sin(t * 1.6), rot: 0.09 * Math.cos(t * 0.8), sx: 1, sy: 1 + 0.08 * Math.sin(t * 15), flip: Math.cos(t * 0.8) < 0 }),
    slither: t => ({ dx: 10 * Math.sin(t * 0.6), dy: 0, rot: 0, sx: 1, sy: 1, flip: Math.cos(t * 0.6) < 0, wave: [2.6, 0.3, 7] }),
    drive: t => ({ dx: 16 * tri(t * 0.16), dy: 0.5 * Math.sin(t * 22), rot: 0.012 * Math.sin(t * 9), sx: 1, sy: 1, flip: tri(t * 0.16 + 0.25) > 0 }),
    shine: t => ({ dx: 0, dy: 0, rot: 0.13 * Math.sin(t * 1.3), sx: 1 + 0.05 * Math.sin(t * 3.2), sy: 1 + 0.05 * Math.sin(t * 3.2), flip: false }),
    float: t => ({ dx: 3 * Math.sin(t * 0.6), dy: 3.5 * Math.sin(t * 1.3), rot: 0.04 * Math.sin(t * 0.9), sx: 1, sy: 1, flip: false }),
    hop: t => { const p = (t * 1.3) % 1, up = 4 * p * (1 - p); return { dx: 12 * Math.sin(t * 0.5), dy: -17 * up, rot: 0, sx: 1 + 0.1 * (1 - up) ** 8, sy: 1 - 0.1 * (1 - up) ** 8, flip: Math.cos(t * 0.5) < 0 }; },
    blast: t => {                                     // shakes, shoots off the top, comes back from below
      const p = t % 4.4;
      if (p < 1.1) return { dx: 0.8 * Math.sin(t * 60), dy: 0, rot: 0, sx: 1, sy: 1, flip: false };
      if (p < 2.3) return { dx: 0, dy: -130 * ((p - 1.1) / 1.2) ** 2, rot: 0, sx: 0.96, sy: 1.06, flip: false };
      if (p < 3.3) return { dx: 0, dy: 110 * (1 - (p - 2.3)) ** 2, rot: 0, sx: 1, sy: 1, flip: false };
      return { dx: 0, dy: 0, rot: 0.03 * Math.sin(t * 5), sx: 1, sy: 1, flip: false };
    },
    waddle: t => ({ dx: 11 * Math.sin(t * 0.6), dy: -1.2 * Math.abs(Math.sin(t * 5)), rot: 0.16 * Math.sin(t * 5), sx: 1, sy: 1, flip: Math.cos(t * 0.6) < 0 }),
    wiggle: t => ({ dx: 2.5 * Math.sin(t * 9), dy: 0, rot: 0.1 * Math.sin(t * 9), sx: 1, sy: 1, flip: false }),
    spin: t => ({ dx: 0, dy: 0, rot: t * 1.4, sx: 1, sy: 1, flip: false }),               // round and round (the one way of moving that turns right over)
    bounce: t => { const p = (t * 1.6) % 1, up = 4 * p * (1 - p); return { dx: 0, dy: -12 * up, rot: 0, sx: 1 + 0.16 * (1 - up) ** 6, sy: 1 - 0.16 * (1 - up) ** 6, flip: false }; },
    dance: t => ({ dx: 7 * Math.sin(t * 2.2), dy: -5 * Math.abs(Math.sin(t * 4.4)), rot: 0.22 * Math.sin(t * 4.4), sx: 1 + 0.05 * Math.sin(t * 8.8), sy: 1 - 0.05 * Math.sin(t * 8.8), flip: Math.sin(t * 1.1) < 0 }),
    zoom: t => ({ dx: 19 * tri(t * 0.42), dy: 0.6 * Math.sin(t * 30), rot: 0.02 * Math.sin(t * 12), sx: 1.04, sy: 0.96, flip: tri(t * 0.42 + 0.25) > 0 }),
    sway: t => ({ dx: 0, dy: 0, rot: 0.1 * Math.sin(t * 1.6), sx: 1, sy: 1 + 0.02 * Math.sin(t * 3.2), flip: false }),
    sleep: t => ({ dx: 0, dy: 0.8 * Math.sin(t * 1.3), rot: 0.025 * Math.sin(t * 0.65), sx: 1 + 0.04 * Math.sin(t * 1.3), sy: 1 - 0.03 * Math.sin(t * 1.3), flip: false }),   // breathing, its eyes shut
  };
  const STILL = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, flip: false };
  // a little unrest for every point of every line, new eight times a second: the look of a drawing that is alive
  const unrest = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return (n - Math.floor(n)) - 0.5; };

  /** Where the hand of an arm or the foot of a leg goes when the finger only tapped: an arm out to the side it is on, a leg straight down. */
  function reach(kind, at) {
    return kind === 'arm' ? [at[0] + (at[0] < 50 ? -15 : 15), at[1] + 5] : [at[0], at[1] + 17];
  }

  /** Draw a drawing. `o`: { t, kind (a living drawing moves), white (for the judge), talk (it is saying its line), at: [x, y, size] on the canvas,
   *  free (not cut off at the edge of its square: a drawing walking about a bigger picture), light (on a light picture: the inks the judge gets) }. */
  function paint(c, drawing, o) {
    const at = o.at, k = at[2] / 100;
    const m = o.kind ? (MOVES[o.kind] || MOVES.float)(o.t) : STILL;
    const beat = Math.floor((o.t || 0) * 8);
    c.save();
    c.translate(at[0], at[1]);
    if (!o.free) { c.beginPath(); c.rect(0, 0, at[2], at[2]); c.clip(); }
    if (o.white) { c.fillStyle = '#fff'; c.fillRect(0, 0, at[2], at[2]); }
    c.translate((50 + m.dx) * k, (56 + m.dy) * k);
    c.rotate(m.rot);
    c.scale(m.sx * (m.flip ? -1 : 1), m.sy);
    c.translate(-50 * k, -56 * k);
    const place = (p, line, i) => {
      let x = p[0], y = p[1];
      if (m.wave) y += m.wave[0] * Math.sin(m.wave[1] * x + m.wave[2] * o.t);
      if (o.kind) { x += 0.8 * unrest(line, i, beat); y += 0.8 * unrest(line + 57, i, beat); }
      return [x * k, y * k];
    };
    const ink = color => ((o.white || o.light) ? (ON_WHITE[color] || color) : color);       // (light: drawn on a light picture, without the white square)
    c.lineCap = 'round'; c.lineJoin = 'round';
    const parts = drawing.parts || [];
    // its legs and arms first: they are behind the body. They swing as it goes.
    parts.forEach((part, n) => {
      if (part.kind !== 'arm' && part.kind !== 'leg') return;
      const from = place(part.at, 700 + n, 0), end = part.to || reach(part.kind, part.at);
      let dx = (end[0] - part.at[0]) * k, dy = (end[1] - part.at[1]) * k;
      if (o.kind) {                                    // an arm waves, a leg walks (each leg out of step with the one before)
        const turn = part.kind === 'arm' ? 0.5 * Math.sin(o.t * 5.2 + n * 1.9) : 0.38 * Math.sin(o.t * 6 + n * Math.PI);
        const cs = Math.cos(turn), sn = Math.sin(turn);
        [dx, dy] = [dx * cs - dy * sn, dx * sn + dy * cs];
      }
      c.strokeStyle = ink(part.color || CRAYONS[0]); c.lineWidth = 2.6 * k;
      c.beginPath(); c.moveTo(from[0], from[1]); c.lineTo(from[0] + dx, from[1] + dy); c.stroke();
      c.fillStyle = ink(part.color || CRAYONS[0]);
      c.beginPath();
      if (part.kind === 'arm') c.arc(from[0] + dx, from[1] + dy, 2.6 * k, 0, 7);
      else c.ellipse(from[0] + dx + 1.6 * k, from[1] + dy, 3.6 * k, 1.9 * k, 0, 0, 7);
      c.fill();
    });
    drawing.start.concat(drawing.lines).forEach((line, n) => {
      if (!line.pts.length) return;
      c.strokeStyle = ink(line.color);
      c.lineWidth = line.width * k;
      c.beginPath();
      line.pts.forEach((p, i) => { const q = place(p, n, i); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); });
      if (line.pts.length === 1) { const q = place(line.pts[0], n, 0); c.lineTo(q[0] + 0.01, q[1]); }
      c.stroke();
    });
    // its mouth: it smiles; alive, it opens and shuts, fastest while it says its line
    parts.forEach((part, n) => {
      if (part.kind !== 'mouth' && part.kind !== 'nose') return;
      const q = place(part.at, 800 + n, 0);
      c.save();
      c.translate(q[0], q[1]);
      if (part.kind === 'nose') {
        const twitch = o.kind ? 1 + 0.16 * Math.max(0, Math.sin(o.t * 9 + n)) * (Math.sin(o.t * 1.3) > 0.2 ? 1 : 0) : 1;
        c.scale(twitch, twitch);
        c.beginPath(); c.ellipse(0, 0, 2.7 * k, 2.2 * k, 0, 0, 7); c.fillStyle = '#ff8fa3'; c.fill();
        c.lineWidth = 0.6 * k; c.strokeStyle = '#111'; c.stroke();
      } else {
        const open = o.kind ? (o.talk ? 0.25 + 0.75 * Math.abs(Math.sin(o.t * 9)) : Math.max(0, Math.sin(o.t * 2.1 + n)) ** 4) : 0;
        if (open > 0.08) {
          c.beginPath(); c.ellipse(0, 0, 5 * k, (0.8 + 3.4 * open) * k, 0, 0, 7); c.fillStyle = '#7a1022'; c.fill();
          c.lineWidth = 0.7 * k; c.strokeStyle = '#111'; c.stroke();
          if (open > 0.45) { c.beginPath(); c.ellipse(0, 1.6 * open * k, 2.6 * k, 1.3 * open * k, 0, 0, 7); c.fillStyle = '#ff7a9c'; c.fill(); }
        } else {
          c.beginPath(); c.arc(0, -3.2 * k, 6 * k, 0.25 * Math.PI, 0.75 * Math.PI); c.lineWidth = 1.5 * k; c.strokeStyle = o.white ? '#7a1022' : '#ff5d7a'; c.stroke();
        }
      }
      c.restore();
    });
    // its eyes: they look about, and blink
    const blink = o.kind === 'sleep' || (o.kind && ((o.t + 0.4) % 3.3) < 0.14);
    (drawing.eyes || []).forEach((eye, n) => {
      const q = place(eye, 900 + n, 0);
      c.save();
      c.translate(q[0], q[1]);
      if (blink) c.scale(1, 0.12);
      c.beginPath(); c.arc(0, 0, 4.4 * k, 0, 7); c.fillStyle = '#fff'; c.fill();
      c.lineWidth = 0.7 * k; c.strokeStyle = '#111'; c.stroke();
      const look = o.kind ? [1.5 * Math.cos(o.t * 1.1), 1.2 * Math.sin(o.t * 1.7)] : [0.6, 0.4];
      c.beginPath(); c.arc(look[0] * k, look[1] * k, 2 * k, 0, 7); c.fillStyle = '#111'; c.fill();
      c.restore();
    });
    c.restore();
  }

  /** The drawing as a picture on white, for the judge. */
  function picture(drawing) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 384;
    paint(sheet.getContext('2d'), drawing, { at: [0, 0, 384], white: true, t: 0 });
    return sheet.toDataURL('image/png');
  }

  /** A drawing made small for keeping: every number to one place, and nothing but what a drawing is made of. */
  function plain(drawing) {
    const r = n => Math.round(n * 10) / 10, at = p => [r(p[0]), r(p[1])];
    const line = l => ({ color: String(l.color), width: r(l.width), pts: l.pts.map(at) });
    return { start: drawing.start.map(line), lines: drawing.lines.map(line), eyes: (drawing.eyes || []).map(at),
      parts: (drawing.parts || []).map(p => Object.assign({ kind: p.kind, at: at(p.at), color: String(p.color || CRAYONS[0]) }, p.to ? { to: at(p.to) } : {})) };
  }

  // ---- the sheet to draw on -------------------------------------------------------------
  /** opts: { start: lines, onChange() } -> { drawing(), count(), undo(), clear(), setColor(c), setWidth(w), stick(kind), lock(), eyes(then), alive(kind), destroy() } */
  function sheet(canvas, opts) {
    const c = canvas.getContext('2d'), S = canvas.width;
    const drawing = { start: opts.start, lines: [], eyes: [], parts: [] };
    const made = [];                                   // what was added, in order: 'line', 'eye' or 'part' (for Undo)
    let color = CRAYONS[0], width = 2.6, finger = null, line = null, locked = false, wantEyes = null, kind = '', frame = 0, began = 0, gone = false;
    let sticking = '', limb = null, talking = 0;       // the part the next touches stick on; an arm or leg being pulled out; until when it talks
    const place = event => { const b = canvas.getBoundingClientRect(); return [(event.clientX - b.left) / b.width * 100, (event.clientY - b.top) / b.height * 100]; };
    const draw = () => {
      c.clearRect(0, 0, S, S);
      paint(c, drawing, { at: [0, 0, S], kind, t: kind ? (Date.now() - began) / 1000 : 0, talk: Date.now() < talking });
    };
    const loop = () => { if (gone || !kind) return; draw(); frame = requestAnimationFrame(loop); };
    const changed = () => { if (opts.onChange) opts.onChange(); };
    const down = event => {
      if (gone) return;
      event.preventDefault();
      if (wantEyes) {                                  // where its eyes go: a touch for each
        drawing.eyes.push(place(event));
        draw();
        if (drawing.eyes.length >= 2) { const then = wantEyes; wantEyes = null; setTimeout(then, 350); }
        return;
      }
      if (locked || finger !== null) return;
      finger = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* not held */ }
      const p = place(event);
      if (sticking === 'eye') { drawing.eyes.push(p); made.push('eye'); draw(); return; }
      if (sticking === 'mouth' || sticking === 'nose') { drawing.parts.push({ kind: sticking, at: p, color }); made.push('part'); draw(); return; }
      if (sticking === 'arm' || sticking === 'leg') {   // pulled out from where it joins the body to where the hand or foot is
        limb = { kind: sticking, at: p, to: reach(sticking, p), color };
        drawing.parts.push(limb); made.push('part'); draw(); return;
      }
      line = { color, width, pts: [p] };
      drawing.lines.push(line); made.push('line');
      draw();
    };
    const move = event => {
      if (finger !== event.pointerId) return;
      event.preventDefault();
      const p = place(event);
      if (limb) { if (Math.hypot(p[0] - limb.at[0], p[1] - limb.at[1]) > 5) { limb.to = p; draw(); } return; }
      if (!line) return;
      const last = line.pts[line.pts.length - 1];
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.7) return;
      line.pts.push(p);
      draw();
    };
    const up = event => {
      if (finger !== event.pointerId) return;
      finger = null; line = null; limb = null;
      changed();
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    draw();
    return {
      drawing: () => drawing,
      count: () => ({ lines: drawing.lines.length, parts: drawing.parts.length, colours: new Set(drawing.lines.map(l => l.color)).size,
                      ink: drawing.lines.reduce((sum, l) => sum + l.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l.pts[i][0], p[1] - l.pts[i][1]), 0), 0) }),
      setColor(value) { color = value; }, setWidth(value) { width = value; },
      /** The next touches stick this on ('eye', 'mouth', 'nose', 'arm', 'leg'); '' is the crayon again. */
      stick(part) { sticking = PARTS[part] ? part : ''; },
      undo() {
        if (locked) return;
        const last = made.pop();
        if (last === 'eye') drawing.eyes.pop(); else if (last === 'part') drawing.parts.pop(); else drawing.lines.pop();
        draw(); changed();
      },
      clear() { if (!locked) { drawing.lines.length = 0; drawing.eyes.length = 0; drawing.parts.length = 0; made.length = 0; draw(); changed(); } },
      lock() { locked = true; finger = null; line = null; limb = null; },
      /** Ask where the eyes go: two touches, then `then` is called. noEyes() skips it. */
      eyes(then) { wantEyes = then; },
      noEyes() { const then = wantEyes; wantEyes = null; if (then) then(); },
      /** It comes alive. */
      alive(how) { kind = how; began = Date.now(); cancelAnimationFrame(frame); loop(); },
      /** It says its line: its mouth goes for that long. */
      talk(ms) { talking = Date.now() + ms; },
      destroy() {
        gone = true; cancelAnimationFrame(frame);
        canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
        canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
      },
    };
  }

  // ---- the game's own meter, for a box without a judge -------------------------------------
  /** A score, 1 to 10, from how much was drawn: lines, colours, eyes and the other parts stuck on.
   *  Never mean, never a 10. It cannot tell a pig from a scribble, so it praises what it can count. */
  function meter(count, eyes, thing) {
    const parts = count.parts || 0, drawn = count.lines + parts;
    if (!drawn) return { score: 1, sees: '', says: 'I can only see the shape. Draw all over it next time!', match: 'empty' };
    const score = Math.min(9, 4 + (drawn >= 3 ? 1 : 0) + (drawn >= 7 ? 1 : 0) + (count.colours >= 2 ? 1 : 0) + (count.colours >= 3 ? 1 : 0) + (eyes || parts ? 1 : 0));
    const what = `What ${thing.replace(/^the /, 'a ')}!`;
    const more = count.colours >= 3 ? ' So many colours!' : (eyes ? ' I love its eyes.' : (parts ? ' I love its face.' : (drawn >= 7 ? ' So much to look at.' : '')));
    return { score, sees: '', says: what + more, match: '' };
  }
  const stars = score => Math.max(1, Math.min(5, Math.round(score / 2)));

  /** Ask the box's judge about a drawing. Resolves with its verdict, or the meter's when there is none in time. */
  function judged(drawing, count, idea, shapeName, others) {
    const own = meter(count, drawing.eyes.length, idea[0]);
    if (!(count.lines + (count.parts || 0))) return Promise.resolve(own);
    const asked = fetch('/api/doodle/judge', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: picture(drawing), asked: idea[0], shape: shapeName, others, strokes: count.lines + (count.parts || 0), colours: count.colours }),
    }).then(r => r.json()).then(v => (v && typeof v.score === 'number' && v.says ? v : own)).catch(() => own);
    return Promise.race([asked, wait(20000).then(() => own)]);
  }

  /** Keep a doodle that came alive in the gallery (the server's; nothing is said if it cannot be). */
  function keep(name, idea, shapeName, drawing, verdict) {
    try {
      fetch('/api/doodle/keep', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, thing: idea[0], picture: idea[1], move: idea[2], says: idea[3], shape: shapeName, score: verdict.score, verdict: verdict.says, drawing: plain(drawing) }) }).catch(() => { /* not kept this time */ });
    } catch (e) { /* not kept this time */ }
  }

  // ==========================================================================
  // DOODLE BUG
  // ==========================================================================
  QuizDex.register({
    id: 'bug', title: 'Doodle Bug', icon: '🐛', subject: 'world', min: 3, max: 14, party: true,
    blurb: 'A shape, and something to make of it. Draw it, stick on eyes, a mouth, arms and legs, and it comes alive.',
    start(ctx) {
      const players = ctx.sides, alone = players.length < 2;
      const rounds = alone ? 3 : 2;
      // one thing to draw for each round: the shape and the things come from the youngest player's level
      const choices = menu(Math.min(...players.map(p => p.level)));
      const asked = [];
      while (asked.length < rounds) {
        const one = pick(choices), idea = pick(one.ideas);
        if (!asked.some(a => a.idea[0] === idea[0])) asked.push({ shape: one.shape, idea });
      }
      const totals = players.map(() => 0), kept = [];           // kept: every drawing with its verdict, for the end
      let tool = null, turn = 0, round = 0, timer = 0;
      this.stop = () => { clearInterval(timer); if (tool) { tool.destroy(); tool = null; } };
      ctx.ahead(asked.map(a => `Turn ${SHAPES[a.shape][0]} into ${a.idea[0]}!`).concat(asked.map(a => a.idea[3]).filter(Boolean),
        ['Where do its eyes go? Tap two times.', 'It is alive!', 'The judge is looking.'], players.map(p => `${p.name}, your turn!`)));

      const next = () => {
        clearInterval(timer);
        if (tool) { tool.destroy(); tool = null; }
        if (!ctx.alive()) return;
        if (round >= rounds) return finish();
        const player = players[turn], job = asked[round], idea = job.idea, shape = SHAPES[job.shape];
        const ask = `Turn ${shape[0]} into ${idea[0]}!`;
        ctx.stage.innerHTML = ctx.head(round, rounds, alone ? totals[0] : round) +
          `<div class="qg-round qg-doodle">
             <div class="qg-ask"><span class="qg-doodle-pic" aria-hidden="true">${idea[1]}</span> Turn ${_esc(shape[0])} into <b>${_esc(idea[0])}</b>${alone ? '' : ` <i class="qg-doodle-who"><span class="qd-av">${player.avatar}</span>${_esc(player.name)}</i>`}</div>
             <div class="qg-doodle-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="The sheet to draw on. It starts with ${_esc(shape[0])}."></canvas>
               <div class="qg-doodle-over" hidden></div><div class="qg-doodle-says" hidden></div></div>
             <div class="qg-doodle-tools">
               <div class="qg-crayons" role="group" aria-label="Crayons">${CRAYONS.map((c, i) => `<button type="button" class="${i ? '' : 'on'}" data-color="${c}" style="--ink:${c}" aria-label="Crayon ${i + 1}"></button>`).join('')}</div>
               <button type="button" class="qg-thick" data-width="2.6" aria-label="A thin line"><i style="--w:6px"></i></button>
               <button type="button" class="qg-thick" data-width="5.4" aria-label="A thick line"><i style="--w:13px"></i></button>
               <div class="qg-stickers" role="group" aria-label="Stick on">${Object.keys(PARTS).map(part => `<button type="button" data-part="${part}" aria-label="${PARTS[part][1]}">${PARTS[part][0]}</button>`).join('')}</div>
             </div>
             ${alone ? '' : '<div class="qg-bar"><i style="width:100%"></i></div>'}
             <div class="qg-foot"><button type="button" class="qg-again" data-do="hear">🔊 Again</button><button type="button" class="qg-again" data-do="undo">↶ Undo</button><button type="button" class="qg-clear" data-do="clear">Start over</button><button type="button" class="quiz-big" data-do="done">Done ✓</button><div class="qg-say" aria-live="polite"></div></div>
           </div>`;
        const root = ctx.stage.querySelector('.qg-doodle');
        const over = root.querySelector('.qg-doodle-over'), bubble = root.querySelector('.qg-doodle-says');
        // (the line under the buttons: looked for each time, because the buttons are put anew when the drawing is done)
        const tell = words => { const el = root.querySelector('.qg-say'); if (el) el.textContent = words; };
        const mine = tool = sheet(root.querySelector('canvas'), { start: shape[1].map(pts => ({ color: START_INK, width: 2.6, pts })) });
        const crayons = Array.from(root.querySelectorAll('[data-color]')), stickers = Array.from(root.querySelectorAll('[data-part]'));
        crayons.forEach(b => b.addEventListener('click', () => {                 // a crayon: its colour, and drawing again
          crayons.forEach(o => o.classList.toggle('on', o === b));
          stickers.forEach(o => o.classList.remove('on'));
          mine.setColor(b.dataset.color);
          mine.stick('');
          tell('');
        }));
        const words = { eye: 'Tap where an eye goes.', mouth: 'Tap where its mouth goes.', nose: 'Tap where its nose goes.', arm: 'Pull an arm out from its body.', leg: 'Pull a leg out from its body.' };
        stickers.forEach(b => b.addEventListener('click', () => {                // a part: the next touches stick it on
          const off = b.classList.contains('on');
          stickers.forEach(o => o.classList.toggle('on', o === b && !off));
          mine.stick(off ? '' : b.dataset.part);
          tell(off ? '' : words[b.dataset.part]);
        }));
        const thick = Array.from(root.querySelectorAll('[data-width]'));
        thick[0].classList.add('on');
        thick.forEach(b => b.addEventListener('click', () => { thick.forEach(o => o.classList.toggle('on', o === b)); mine.setWidth(Number(b.dataset.width)); }));
        root.querySelector('[data-do="undo"]').addEventListener('click', () => mine.undo());
        root.querySelector('[data-do="clear"]').addEventListener('click', () => mine.clear());
        root.querySelector('[data-do="hear"]').addEventListener('click', () => ctx.say(ask, { always: true }));
        let done = false;

        const reveal = async () => {                      // it comes alive, and is judged
          if (!ctx.alive() || mine !== tool) return;
          over.hidden = true;
          const count = mine.count();
          const verdict = judged(mine.drawing(), count, idea, shape[0], pick3(choices, idea[0]));
          mine.alive(idea[2]);
          ctx.sound(true);
          if (idea[3]) { bubble.textContent = idea[3]; bubble.hidden = false; }
          tell('It is alive!');
          mine.talk(idea[3] ? 2600 : 900);
          await ctx.say(idea[3] || 'It is alive!');
          if (!ctx.alive() || mine !== tool) return;
          tell('The judge is looking…');
          const [v] = await Promise.all([verdict, wait(1600)]);
          if (!ctx.alive() || mine !== tool) return;
          bubble.hidden = true;
          totals[turn] += v.score;
          kept.push({ player: turn, round, drawing: mine.drawing(), kind: idea[2], idea, verdict: v });
          const saved = count.lines + count.parts > 0 && !!player.card;
          if (saved) keep(player.name, idea, shape[0], mine.drawing(), v);
          const last = round === rounds - 1 && turn === players.length - 1;
          root.querySelector('.qg-foot').innerHTML = `
            <div class="qg-verdict">
              <div class="qg-verdict-stars" aria-label="${stars(v.score)} of 5 stars">${[1, 2, 3, 4, 5].map(i => `<span class="${i <= stars(v.score) ? 'won' : ''}">★</span>`).join('')}<b>${v.score}<small>/10</small></b></div>
              ${v.sees ? `<div class="qg-verdict-sees">The judge sees: <b>${_esc(v.sees)}</b></div>` : ''}
              <div class="qg-verdict-says">${_esc(v.says)}${saved ? ' <i class="qg-verdict-kept">🖼️ In the gallery.</i>' : ''}</div>
            </div>
            <button type="button" class="quiz-big" data-do="on">${last ? (alone ? 'Finish' : 'Who won?') : (alone ? 'Next doodle' : 'Next player')}</button>`;
          root.querySelector('[data-do="on"]').addEventListener('click', () => {
            turn += 1;
            if (turn >= players.length) { turn = 0; round += 1; }
            next();
          });
          mine.talk(2200);
          ctx.say(v.says);
        };
        const finishDrawing = () => {
          if (done || !ctx.alive()) return;
          done = true;
          clearInterval(timer);
          mine.lock();
          root.querySelector('.qg-doodle-tools').hidden = true;
          const bar = root.querySelector('.qg-bar');
          if (bar) bar.hidden = true;
          root.querySelector('.qg-foot').innerHTML = '<div class="qg-say" aria-live="polite"></div>';
          const count = mine.count();
          if (!(count.lines + count.parts) || mine.drawing().eyes.length) return reveal();   // nothing to put eyes on, or it has its eyes already
          over.innerHTML = '<span>👀 Where do its eyes go? Tap two times.</span><button type="button" class="qg-skip">No eyes</button>';
          over.hidden = false;
          ctx.say('Where do its eyes go? Tap two times.');
          mine.eyes(reveal);
          over.querySelector('button').addEventListener('click', () => mine.noEyes());
        };
        root.querySelector('[data-do="done"]').addEventListener('click', finishDrawing);
        if (!alone) {                                    // a turn lasts a minute and a half
          const until = Date.now() + 90000, bar = root.querySelector('.qg-bar i');
          timer = setInterval(() => {
            const left = until - Date.now();
            bar.style.width = Math.max(0, left / 900) + '%';
            if (left <= 0) finishDrawing();
          }, 250);
        }
        ctx.say(alone ? ask : `${player.name}, your turn! ${ask}`);
      };
      // three other things of the game, for the judge to choose among
      const pick3 = (list, not) => {
        const names = [...new Set(list.flatMap(one => one.ideas.map(i => i[0])))].filter(n => n !== not);
        return names.sort(() => Math.random() - 0.5).slice(0, 6);
      };

      const finish = () => {
        if (alone) return ctx.finish(10 * totals[0] / rounds);
        // on the end screen each player's best drawing is alive again, small
        ctx.finishParty(totals, rounds * 10, (el, i) => {
          const best = kept.filter(k => k.player === i).sort((a, b) => b.verdict.score - a.verdict.score)[0];
          if (!best) return;
          const small = document.createElement('canvas');
          small.width = small.height = 220;
          el.appendChild(small);
          const pen = small.getContext('2d'), began = Date.now();
          const loop = () => {
            if (!document.body.contains(small)) return;
            pen.clearRect(0, 0, 220, 220);
            paint(pen, best.drawing, { at: [0, 0, 220], kind: best.kind, t: (Date.now() - began) / 1000 });
            requestAnimationFrame(loop);
          };
          loop();
        });
      };
      next();
    },
  });

  // ==========================================================================
  // THE GALLERY — every doodle that came alive, still alive
  // ==========================================================================
  /** Is this what a drawing is made of? (What the gallery is sent back is looked at before it is drawn.) */
  function sound(d) {
    const pt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
    const line = l => l && typeof l.color === 'string' && Number.isFinite(l.width) && Array.isArray(l.pts) && l.pts.every(pt);
    return !!d && Array.isArray(d.start) && Array.isArray(d.lines) && d.start.every(line) && d.lines.every(line) &&
      (d.eyes || []).every(pt) && (d.parts || []).every(p => p && PARTS[p.kind] && pt(p.at) && (p.to === undefined || pt(p.to)));
  }
  const day = at => { try { return new Date(at * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); } catch (e) { return ''; } };

  QuizDex.register({
    id: 'gallery', title: 'Doodle Gallery', icon: '🖼️', subject: 'world', min: 3, max: 14, show: true,
    blurb: 'Every doodle that came alive is here, still alive. Tap one to see it big.',
    start(ctx) {
      const PER = 12;                                    // doodles on a page: the wall has no scrolling, so the gallery turns pages
      let gone = false, frame = 0, shown = [], big = null, tick = 0, leaf = 0;
      const began = Date.now();
      this.stop = () => { gone = true; cancelAnimationFrame(frame); };
      ctx.stage.innerHTML = '<div class="qg-round qg-gallery"><div class="qg-gallery-all"><div class="qg-gallery-grid" aria-live="polite"><p>Looking for doodles…</p></div><div class="qg-foot qg-gallery-leaves" hidden></div></div><div class="qg-gallery-big" hidden></div></div>';
      const root = ctx.stage.querySelector('.qg-gallery'), all = root.querySelector('.qg-gallery-all'), grid = root.querySelector('.qg-gallery-grid'), leaves = root.querySelector('.qg-gallery-leaves'), stage = root.querySelector('.qg-gallery-big');

      const open = index => {
        const one = shown[index];
        if (!one) return;
        big = { one, index };
        all.hidden = true;
        stage.hidden = false;
        stage.innerHTML = `
          <div class="qg-ask"><span class="qg-doodle-pic" aria-hidden="true">${_esc(one.picture)}</span> <b>${_esc(one.thing)}</b>, by ${_esc(one.name)}</div>
          <div class="qg-doodle-sheet"><canvas class="qg-canvas" width="720" height="720" aria-label="${_esc(one.thing)}, a doodle by ${_esc(one.name)}"></canvas>${one.says ? `<div class="qg-doodle-says">${_esc(one.says)}</div>` : ''}</div>
          <div class="qg-gallery-about">${day(one.at)} · made of ${_esc(one.shape)} · ${'★'.repeat(stars(one.score))}${one.verdict ? ` · “${_esc(one.verdict)}”` : ''}</div>
          <div class="qg-foot"><button type="button" class="qg-again" data-go="-1" ${index > 0 ? '' : 'disabled'}>‹ Newer</button><button type="button" class="quiz-big" data-go="0">All the doodles</button><button type="button" class="qg-again" data-go="1" ${index < shown.length - 1 ? '' : 'disabled'}>Older ›</button></div>`;
        big.pen = stage.querySelector('canvas').getContext('2d');
        big.since = Date.now();
        stage.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
          const by = Number(b.dataset.go);
          if (by) return open(index + by);
          big = null; stage.hidden = true; all.hidden = false;
          turn(Math.floor(index / PER));                  // back on the page the doodle is on
        }));
        if (one.says) ctx.say(one.says);
      };

      // a page of the gallery: so many doodles, newest first, and the buttons that turn the pages
      const turn = to => {
        const pages = Math.max(1, Math.ceil(shown.length / PER));
        leaf = Math.max(0, Math.min(pages - 1, to));
        shown.forEach(one => { one.pen = null; });
        grid.innerHTML = shown.slice(leaf * PER, leaf * PER + PER).map((one, i) => `
          <button type="button" data-open="${leaf * PER + i}"><canvas width="220" height="220" aria-hidden="true"></canvas>
            <b>${_esc(one.picture)} ${_esc(one.thing)}</b><small>${_esc(one.name)} · ${day(one.at)}</small></button>`).join('');
        grid.querySelectorAll('[data-open]').forEach(b => {
          const i = Number(b.dataset.open);
          shown[i].pen = b.querySelector('canvas').getContext('2d');
          b.addEventListener('click', () => open(i));
        });
        leaves.hidden = pages < 2;
        leaves.innerHTML = `<button type="button" class="qg-again" data-leaf="-1" ${leaf > 0 ? '' : 'disabled'}>‹ Newer</button><span>${leaf + 1} of ${pages}</span><button type="button" class="qg-again" data-leaf="1" ${leaf < pages - 1 ? '' : 'disabled'}>Older ›</button>`;
        leaves.querySelectorAll('[data-leaf]').forEach(b => b.addEventListener('click', () => turn(leaf + Number(b.dataset.leaf))));
      };

      const loop = () => {
        if (gone || !document.body.contains(root)) return;
        const t = (Date.now() - began) / 1000;
        tick += 1;
        if (big) {
          big.pen.clearRect(0, 0, 720, 720);
          paint(big.pen, big.one.drawing, { at: [0, 0, 720], kind: big.one.move, t: (Date.now() - big.since) / 1000, talk: Date.now() - big.since < 2600 });
        } else if (tick % 5 === 0) {                     // the small ones on the page move too, at a gentler pace
          shown.slice(leaf * PER, leaf * PER + PER).forEach(one => { if (!one.pen) return; one.pen.clearRect(0, 0, 220, 220); paint(one.pen, one.drawing, { at: [0, 0, 220], kind: one.move, t: t + one.id }); });
        }
        frame = requestAnimationFrame(loop);
      };

      fetch('/api/doodle/gallery').then(r => r.json()).then(said => {
        if (gone) return;
        shown = (said.doodles || []).filter(one => sound(one.drawing) && MOVES[one.move]);
        if (!shown.length) { grid.innerHTML = '<p>No doodles yet. Play Doodle Bug, and every doodle that comes alive is kept here.</p>'; return; }
        turn(0);
        loop();
      }).catch(() => { if (!gone) grid.innerHTML = '<p>The gallery cannot be reached just now.</p>'; });
    },
  });

  return { SHAPES, IDEAS, MOVES, CRAYONS, PARTS, menu, meter, stars, paint, picture, plain, sheet, reach, sound };
})();
window.Doodle = Doodle;
