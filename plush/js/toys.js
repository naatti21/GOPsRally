// The roster. Numbers only; how a move behaves is in moves.js, how a toy looks is in shapes.js.
export const TOYS = {
  bear: { name: 'Bruno', species: 'Teddy bear', role: 'Grappler', line: 'Hugs first, throws after.',
    hp: 208, speed: 4.5, mass: 1.5, r: .62, power: 1.05, reach: .02, pace: .97, a: 'hug', b: 'flop', fatal: 'The Big Squeeze' },
  rabbit: { name: 'Hops', species: 'Rabbit', role: 'Kicker', line: 'All legs, no patience.',
    hp: 172, speed: 6, mass: .8, r: .5, power: 1.06, reach: .05, pace: 1.12, a: 'dropkick', b: 'headhop', fatal: 'Moon Launch' },
  elephant: { name: 'Nelly', species: 'Elephant', role: 'Heavyweight', line: 'Pulls you in, runs you over.',
    hp: 202, speed: 4.1, mass: 1.8, r: .68, power: 1.1, reach: .15, pace: .9, a: 'yank', b: 'stampede', fatal: 'Flat Pack' },
  turtle: { name: 'Pebble', species: 'Turtle', role: 'Counter fighter', line: 'Hit the shell and regret it.',
    hp: 210, speed: 4.4, mass: 1.4, r: .6, power: 1, reach: .02, pace: .97, a: 'shellup', b: 'spin', fatal: 'Wash Cycle' },
  dino: { name: 'Rexy', species: 'Dinosaur', role: 'Brawler', line: 'Tiny arms, enormous bite.',
    hp: 196, speed: 4.9, mass: 1.25, r: .58, power: 1.08, reach: .05, pace: 1, a: 'chomp', b: 'tail', fatal: 'Chew Toy' },
  octopus: { name: 'Olga', species: 'Octopus', role: 'Combo fighter', line: 'Turns inside out when angry.',
    hp: 186, speed: 4.9, mass: 1, r: .58, power: 1.03, reach: .15, pace: 1.08, a: 'slapstorm', b: 'flip', fatal: 'Slap Happy' },
  penguin: { name: 'Waddle', species: 'Penguin', role: 'Trickster', line: 'Brought a fish to a fist fight.',
    hp: 192, speed: 5, mass: .95, r: .54, power: 1.07, reach: .05, pace: 1.04, a: 'fish', b: 'slide', fatal: 'Catch of the Day' },
  monkey: { name: 'Coco', species: 'Monkey', role: 'Corner man', line: 'Patches friends, pelts everyone else.',
    hp: 192, speed: 5.5, mass: .85, r: .5, power: 1.11, reach: .12, pace: 1.08, a: 'pitch', b: 'restuff', fatal: 'Prize Every Time' },
};
export const IDS = Object.keys(TOYS);

// what the special button does: `a` on its own, `b` while stepping back
export const SKILLS = {
  hug: { name: 'Bear Hug', cost: 1, text: 'Grab, squeeze and throw. Blocking does not help.' },
  flop: { name: 'Belly Flop', cost: 2, text: 'Jump up and land on them, even if they are lying down.' },
  dropkick: { name: 'Drop Kick', cost: 1, text: 'Fly feet first across the mat and send them into the glass.' },
  headhop: { name: 'Head Hop', cost: 2, text: 'Bounce on their head three times. They see stars.' },
  yank: { name: 'Trunk Yank', cost: 1, text: 'Shoot out the trunk and reel them in for a free combo.' },
  stampede: { name: 'Stampede', cost: 2, text: 'Run through their punches and carry them to the wall.' },
  shellup: { name: 'Shell Up', cost: 1, text: 'Hide. Whoever hits the shell bounces off it.' },
  spin: { name: 'Shell Spin', cost: 2, text: 'Spin across the mat and off the walls, again and again.' },
  chomp: { name: 'Chomp', cost: 1, text: 'Bite, shake from side to side, spit out.' },
  tail: { name: 'Tail Whip', cost: 2, text: 'A full turn that throws them up in the air.' },
  slapstorm: { name: 'Slap Storm', cost: 1, text: 'Eight slaps in one second.' },
  flip: { name: 'Inside Out', cost: 2, text: 'Breaks out of any combo, then hits harder for a while.' },
  fish: { name: 'Fish Slap', cost: 1, text: 'Swing the fish and send them up for a juggle.' },
  slide: { name: 'Belly Slide', cost: 2, text: 'Slide in under a block and bowl them over.' },
  pitch: { name: 'Fastball', cost: 1, text: 'Throw a prize capsule from far away.' },
  restuff: { name: 'Restuff', cost: 2, text: 'Push stuffing back into yourself and your corner.' },
};

// The cup: five teams, each a little better at fighting than the last.
export const CUP = [
  { name: 'The Bottom Shelf', team: ['penguin', 'bear', 'monkey'], skill: .12 },
  { name: 'Car Boot Crew', team: ['rabbit', 'turtle', 'dino'], skill: .36 },
  { name: 'Lost and Found', team: ['octopus', 'monkey', 'elephant'], skill: .6 },
  { name: 'Top Shelf Royals', team: ['dino', 'penguin', 'turtle'], skill: .82 },
  { name: 'Never Been Won', team: ['bear', 'octopus', 'rabbit'], skill: 1 },
];
