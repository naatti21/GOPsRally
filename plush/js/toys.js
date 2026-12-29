// The roster. Numbers only; how a skill behaves is in skills.js, how a toy looks is in shapes.js.
export const TOYS = {
  bear: { name: 'Bruno', species: 'Teddy bear', role: 'Grappler', line: 'Hugs first, throws after.',
    hp: 212, speed: 4.7, mass: 1.5, r: .62, power: 1.05, reach: 1.45, pace: 1, a: 'hug', b: 'flop' },
  rabbit: { name: 'Hops', species: 'Rabbit', role: 'Striker', line: 'All legs, no patience.',
    hp: 160, speed: 6.1, mass: .8, r: .5, power: 1.03, reach: 1.45, pace: 1.18, a: 'dropkick', b: 'headhop' },
  elephant: { name: 'Nelly', species: 'Elephant', role: 'Tank', line: 'Pulls you in, runs you over.',
    hp: 206, speed: 4.3, mass: 1.8, r: .68, power: .82, reach: 1.55, pace: .9, a: 'yank', b: 'stampede' },
  turtle: { name: 'Pebble', species: 'Turtle', role: 'Tank', line: 'Hit the shell and regret it.',
    hp: 238, speed: 4.7, mass: 1.4, r: .6, power: 1.25, reach: 1.45, pace: 1, a: 'shellup', b: 'spin' },
  dino: { name: 'Rexy', species: 'Dinosaur', role: 'Brawler', line: 'Tiny arms, enormous bite.',
    hp: 188, speed: 5.1, mass: 1.25, r: .58, power: 1.1, reach: 1.5, pace: 1, a: 'chomp', b: 'tail' },
  octopus: { name: 'Olga', species: 'Octopus', role: 'Brawler', line: 'Turns inside out when angry.',
    hp: 170, speed: 5, mass: 1, r: .58, power: .8, reach: 1.55, pace: 1.12, a: 'slapstorm', b: 'flip' },
  penguin: { name: 'Waddle', species: 'Penguin', role: 'Striker', line: 'Brought a fish to a fist fight.',
    hp: 178, speed: 5.2, mass: .95, r: .54, power: 1.1, reach: 1.4, pace: 1.05, a: 'fish', b: 'slide' },
  monkey: { name: 'Coco', species: 'Monkey', role: 'Medic', line: 'Stuffs friends, pelts everyone else.',
    hp: 180, speed: 5.6, mass: .85, r: .5, power: 1, reach: 1.6, pace: 1.1, a: 'pitch', b: 'restuff' },
};
for (const t of Object.values(TOYS)) { t.has = `${t.name} has the coin`; t.stop = `Stop ${t.name}!`; }
export const IDS = Object.keys(TOYS);

export const SKILLS = {
  hug: { zone: ['cone', 2.7], name: 'Bear Hug', cd: 8, text: 'Grab an enemy, squeeze the stuffing out and throw them.' },
  flop: { zone: ['spot', 2.3, 5], name: 'Belly Flop', cd: 9, text: 'Jump and land belly first. Everyone nearby goes flying.' },
  dropkick: { zone: ['line', 6.8, 1.2], name: 'Drop Kick', cd: 6, text: 'Fly feet first. The first enemy hit is launched away.' },
  headhop: { zone: ['ring', 6.5], name: 'Head Hop', cd: 9, text: 'Bounce on up to three enemy heads and daze each one.' },
  yank: { zone: ['line', 6.6, 1], name: 'Trunk Yank', cd: 8.5, text: 'Shoot out the trunk and reel an enemy in.' },
  stampede: { zone: ['line', 10, 1.7], name: 'Stampede', cd: 12, text: 'Charge and push enemies along. Into the glass hurts most.' },
  shellup: { zone: ['ring', 1.1], name: 'Shell Up', cd: 7, text: 'Hide in the shell. Attackers bounce off and get hurt.' },
  spin: { zone: ['line', 10, 1.5], name: 'Shell Spin', cd: 9, text: 'Spin across the floor and ricochet off the glass.' },
  chomp: { zone: ['cone', 2.9], name: 'Chomp', cd: 8, text: 'Bite, shake from side to side and spit them out.' },
  tail: { zone: ['ring', 2.6], name: 'Tail Whip', cd: 6, text: 'Sweep the tail all the way round.' },
  slapstorm: { zone: ['cone', 2.3], name: 'Slap Storm', cd: 7, text: 'A flurry of tentacle slaps to everyone in front.' },
  flip: { zone: ['ring', 2], name: 'Inside Out', cd: 13, text: 'Flip inside out. Breaks free of anything, then hits harder and moves faster.' },
  fish: { zone: ['cone', 2.5], name: 'Fish Slap', cd: 7, text: 'Swing the fish and send an enemy up in the air.' },
  slide: { zone: ['line', 9, 1.5], name: 'Belly Slide', cd: 8, text: 'Slide through the crowd and bowl everyone over.' },
  pitch: { zone: ['line', 13, .9], name: 'Fastball', cd: 4.2, text: 'Throw a prize capsule at an enemy.' },
  restuff: { zone: ['ring', 7.5], name: 'Restuff', cd: 10, text: 'Run to the most torn friend and push stuffing back in.' },
};

// The cup: five teams, each a little better at fighting than the last.
export const CUP = [
  { name: 'The Bottom Shelf', team: ['penguin', 'bear', 'monkey'], skill: .1 },
  { name: 'Car Boot Crew', team: ['rabbit', 'turtle', 'dino'], skill: .32 },
  { name: 'Lost and Found', team: ['octopus', 'monkey', 'elephant'], skill: .52 },
  { name: 'Top Shelf Royals', team: ['dino', 'penguin', 'turtle'], skill: .85 },
  { name: 'Never Been Won', team: ['bear', 'octopus', 'rabbit'], skill: .94 },
];
