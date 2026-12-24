// How each toy is sewn: soft blobs (sdf) hung on bones, painted patches, and hard bits (eyes, brows, scarf).
// Model space: feet at y 0, facing +z, the toy's own left is +x, about 1.6 tall before `scale`.
// blob: [bone, kind 'e'|'c', numbers..., colour index]  e: x y z rx ry rz   c: ax ay az bx by bz ra rb
const both = (bone, f) => [f(bone + 'L', 1), f(bone + 'R', -1)];
const e = (bone, x, y, z, rx, ry, rz, c = 0, k = .07) => ({ bone, t: 'e', p: [x, y, z, rx, ry, rz], c, k });
const c = (bone, ax, ay, az, bx, by, bz, ra, rb, col = 0, k = .05) => ({ bone, t: 'c', p: [ax, ay, az, bx, by, bz, ra, rb], c: col, k });
// paint: ellipsoid of colour over the finished surface; fur 0..1 shortens the pile there
const dab = (x, y, z, rx, ry, rz, col, fur = 1) => ({ p: [x, y, z, rx, ry, rz], c: col, fur });

const biped = (o = {}) => {
  const { aw = .115, ax = .3, ay = .72, reach = 1, lx = .17, foot = .19 } = o;
  return {
    bones: { root: [null, 0, 0, 0], body: ['root', 0, .34, 0], head: ['body', 0, .8, 0],
      armL: ['body', ax, ay, 0], armR: ['body', -ax, ay, 0],
      foreL: ['armL', ax + .19 * reach, ay - .2 * reach, .05], foreR: ['armR', -ax - .19 * reach, ay - .2 * reach, .05],
      legL: ['root', lx, .32, .02], legR: ['root', -lx, .32, .02] },
    arms: col => [...both('arm', (b, s) => c(b, s * (ax - .04), ay, 0, s * (ax + .19 * reach), ay - .2 * reach, .05, aw, aw, 0)),
      ...both('fore', (b, s) => c(b, s * (ax + .19 * reach), ay - .2 * reach, .05, s * (ax + .3 * reach), ay - .4 * reach, .11, aw, aw * 1.12, col ?? 0))],
    legs: (col, w = .145) => [...both('leg', (b, s) => c(b, s * lx, .32, .02, s * (lx + .03), .13, .06, w, w * .95, 0)),
      ...both('leg', (b, s) => e(b, s * (lx + .03), .1, .15, .135, .105, foot, col ?? 0))],
  };
};
const ears = (x, y, z, tip) => ({ earL: ['head', x, y, z], earR: ['head', -x, y, z], ...(tip ? { tipL: ['earL', tip[0], tip[1], tip[2]], tipR: ['earR', -tip[0], tip[1], tip[2]] } : {}) });

const B = biped(), RB = biped({ aw: .095, ax: .24, foot: .25 }), EL = biped({ aw: .14, ax: .36, lx: .2 }), TU = biped({ aw: .12, ax: .34, ay: .66, lx: .2 }),
  DI = biped({ aw: .075, ax: .24, ay: .7, reach: .66, lx: .2, foot: .22 }), PE = biped({ aw: .075, ax: .36, ay: .82, reach: 1.15, lx: .16 }), MO = biped({ aw: .085, ax: .23, ay: .72, reach: 1.3, lx: .14 });

export const SHAPES = {
  bear: { scale: 1.1, gait: 'stomp', style: 'punch', fur: .085, palette: ['#c07a34', '#f3d6a4', '#8a4f1e'], eye: [.155, 1.16, .042], mouth: [0, .97, .075, 'w'], nose: [0, 1.075, .07, .05, '#3a1e14'],
    bones: { ...B.bones, ...ears(.29, 1.36, 0), tail: ['body', 0, .42, -.3] },
    blobs: [e('body', 0, .52, 0, .36, .37, .32), e('head', 0, 1.12, .02, .43, .37, .38), e('head', 0, 1.02, .33, .19, .145, .13, 1, .04),
      ...both('ear', (b, s) => e(b, s * .32, 1.43, -.01, .14, .14, .085)), ...B.arms(), ...B.legs(), e('tail', 0, .42, -.35, .1, .1, .1)],
    paint: [dab(0, .5, .3, .24, .27, .2, 1), dab(.32, 1.43, .08, .085, .085, .06, 1), dab(-.32, 1.43, .08, .085, .085, .06, 1), dab(.2, .09, .36, .08, .07, .06, 1), dab(-.2, .09, .36, .08, .07, .06, 1)] },
  rabbit: { scale: 1, gait: 'hop', style: 'kick', fur: .075, palette: ['#f1e9dc', '#f2a7a6', '#ffffff', '#d8c9b4'], eye: [.15, 1.12, .045], mouth: [0, .97, .055, 'w'], nose: [0, 1.045, .042, .032, '#e0697a'],
    bones: { ...RB.bones, ...ears(.13, 1.36, -.02, [.19, 1.68, -.04]), tail: ['body', 0, .4, -.25] },
    blobs: [e('body', 0, .5, 0, .29, .34, .27), e('head', 0, 1.08, .02, .37, .34, .34), e('head', 0, 1, .29, .15, .11, .1, 2, .04),
      ...both('ear', (b, s) => c(b, s * .13, 1.34, -.02, s * .19, 1.68, -.04, .085, .1, 0)), ...both('tip', (b, s) => c(b, s * .19, 1.68, -.04, s * .24, 1.95, -.02, .1, .07, 0)),
      ...RB.arms(), ...RB.legs(), e('tail', 0, .4, -.3, .13, .13, .13, 2)],
    paint: [dab(0, .5, .26, .18, .24, .16, 2), dab(.19, 1.66, .08, .055, .3, .08, 1, .4), dab(-.19, 1.66, .08, .055, .3, .08, 1, .4), dab(.2, .08, .42, .08, .06, .07, 1, .5), dab(-.2, .08, .42, .08, .06, .07, 1, .5), dab(.0, 1.3, -.1, .3, .2, .3, 3)] },
  elephant: { scale: 1.16, gait: 'stomp', style: 'butt', fur: .06, palette: ['#86a5c4', '#f0b3a8', '#dfe8ef', '#6484a6'], eye: [.19, 1.16, .038], mouth: null, nose: null,
    bones: { ...EL.bones, ...ears(.33, 1.16, -.04), tail: ['body', 0, .5, -.32], nose1: ['head', 0, 1.02, .34], nose2: ['nose1', 0, .86, .52], nose3: ['nose2', 0, .7, .6] },
    blobs: [e('body', 0, .54, 0, .42, .4, .37), e('head', 0, 1.12, .03, .39, .36, .36), ...both('ear', (b, s) => e(b, s * .56, 1.13, -.06, .29, .32, .07)),
      c('nose1', 0, 1.02, .32, 0, .86, .5, .13, .105), c('nose2', 0, .86, .5, 0, .7, .58, .105, .09), c('nose3', 0, .7, .58, 0, .58, .7, .09, .1),
      ...EL.arms(), ...EL.legs(undefined, .17), c('tail', 0, .5, -.34, 0, .3, -.46, .035, .05)],
    paint: [dab(.58, 1.13, .02, .19, .22, .08, 1, .7), dab(-.58, 1.13, .02, .19, .22, .08, 1, .7), dab(0, .52, .34, .26, .28, .2, 2), dab(0, .56, .78, .07, .07, .07, 1, .5), dab(.23, .06, .34, .12, .05, .05, 2, .4), dab(-.23, .06, .34, .12, .05, .05, 2, .4)] },
  turtle: { scale: 1.08, gait: 'stomp', style: 'butt', fur: .05, palette: ['#7fbf5f', '#8d5a2f', '#f2e2a8', '#c98a45'], eye: [.13, 1.16, .044], mouth: [0, .99, .1, 'u'], nose: null,
    bones: { ...TU.bones, head: ['body', 0, .8, .06], tail: ['body', 0, .3, -.3] },
    blobs: [e('body', 0, .52, .05, .34, .35, .27, 2), e('body', 0, .58, -.13, .46, .47, .32, 1, .02), c('head', 0, .8, .06, 0, .95, .12, .15, .16), e('head', 0, 1.1, .16, .31, .27, .29),
      ...TU.arms(), ...TU.legs(), c('tail', 0, .24, -.36, 0, .2, -.52, .06, .02)],
    paint: [...[[0, .6], [.27, .78], [-.27, .78], [.28, .38], [-.28, .38], [0, .94], [0, .25]].map(([x, y]) => dab(x, y, -.44 + (x * x + (y - .6) ** 2) * .75, .13, .12, .16, 3, .8))] },
  dino: { scale: 1.08, gait: 'stomp', style: 'butt', fur: .06, palette: ['#ef7135', '#ffd98a', '#2f9c95'], eye: [.21, 1.24, .042], mouth: null, nose: null, spikes: true,
    bones: { ...DI.bones, jaw: ['head', 0, .97, .12], tail: ['body', 0, .42, -.24], tail2: ['tail', 0, .3, -.66] },
    blobs: [e('body', 0, .52, 0, .35, .37, .33), e('head', 0, 1.14, .03, .34, .31, .32), e('head', 0, 1.09, .33, .25, .15, .24, 0, .08), e('jaw', 0, .94, .28, .215, .075, .24, 1, .02),
      ...DI.arms(), ...DI.legs(undefined, .16), c('tail', 0, .42, -.2, 0, .3, -.66, .23, .15), c('tail2', 0, .3, -.66, 0, .32, -1.08, .15, .06)],
    paint: [dab(0, .5, .32, .23, .3, .22, 1), dab(.09, 1.15, .56, .03, .025, .05, 2, .1), dab(-.09, 1.15, .56, .03, .025, .05, 2, .1), dab(.25, .8, -.25, .1, .09, .15, 2), dab(-.28, .62, -.2, .1, .1, .15, 2), dab(.2, .4, -.5, .08, .08, .12, 2), dab(-.16, .4, -.8, .07, .07, .1, 2)] },
  octopus: { scale: 1.08, gait: 'glide', style: 'slap', fur: .075, palette: ['#ff8fa8', '#ffd3cf', '#ffb35c'], palette2: ['#2f4aa8', '#8fd0ff', '#1d2c6e'], eye: [.17, 1.0, .05], mouth: [0, .87, .06, 'u'], mouth2: [0, .85, .07, 'n'], nose: null,
    bones: { root: [null, 0, 0, 0], body: ['root', 0, .4, 0], head: ['body', 0, .62, 0],
      armL: ['body', .3, .52, .1], armR: ['body', -.3, .52, .1], foreL: ['armL', .56, .42, .2], foreR: ['armR', -.56, .42, .2],
      legL: ['root', .2, .34, .1], legR: ['root', -.2, .34, .1], t0: ['root', .24, .36, -.1], t1: ['root', -.24, .36, -.1], t2: ['root', .1, .36, -.22], t3: ['root', -.1, .36, -.22] },
    blobs: [e('body', 0, .48, 0, .33, .2, .31), e('head', 0, 1.02, 0, .5, .47, .47),
      ...both('arm', (b, s) => c(b, s * .24, .5, .08, s * .56, .4, .2, .13, .11)), ...both('fore', (b, s) => c(b, s * .56, .4, .2, s * .78, .5, .28, .11, .075)),
      ...both('leg', (b, s) => c(b, s * .16, .36, .12, s * .3, .12, .34, .13, .105)), ...both('leg', (b, s) => c(b, s * .3, .12, .34, s * .36, .11, .55, .105, .07)),
      ...[['t0', 1, .42, -.12, .68, -.14], ['t1', -1, .42, -.12, .68, -.14], ['t2', 1, .2, -.38, .34, -.6], ['t3', -1, .2, -.38, .34, -.6]].flatMap(([b, s, x, z, x2, z2]) => [c(b, s * .18, .36, z * .6, s * x, .13, z, .13, .105), c(b, s * x, .13, z, s * x2, .12, z2, .105, .07)])],
    paint: [dab(.27, .86, .42, .075, .05, .1, 2), dab(-.27, .86, .42, .075, .05, .1, 2), dab(.18, 1.4, .2, .1, .08, .1, 1), dab(-.25, 1.33, .12, .07, .06, .1, 1), dab(.0, 1.44, -.1, .08, .08, .1, 1), dab(.3, .03, .4, .16, .06, .3, 1, .5), dab(-.3, .03, .4, .16, .06, .3, 1, .5), dab(.7, .4, .32, .14, .05, .09, 1, .5), dab(-.7, .4, .32, .14, .05, .09, 1, .5)] },
  penguin: { scale: 1.02, gait: 'waddle', style: 'fish', fur: .055, palette: ['#27365c', '#fbf6ea', '#f7a62b', '#f9b7a8'], eye: [.14, 1.21, .042], mouth: null, nose: null, beak: true, fish: true,
    bones: { ...PE.bones, head: ['body', 0, .95, 0], tail: ['body', 0, .25, -.3], fish: ['foreR', -.7, .37, .14] },
    blobs: [e('body', 0, .58, 0, .4, .48, .36), e('head', 0, 1.18, .02, .37, .33, .34), ...both('arm', (b, s) => c(b, s * .33, .82, 0, s * .57, .59, .03, .085, .1)), ...both('fore', (b, s) => c(b, s * .57, .59, .03, s * .69, .38, .08, .1, .06)),
      ...both('leg', (b, s) => c(b, s * .16, .3, .02, s * .17, .12, .04, .13, .09, 2)), ...both('leg', (b, s) => e(b, s * .19, .065, .15, .14, .06, .2, 2)), c('tail', 0, .24, -.3, 0, .16, -.44, .08, .03)],
    paint: [dab(0, .55, .36, .3, .42, .3, 1), dab(.14, 1.17, .34, .17, .2, .18, 1), dab(-.14, 1.17, .34, .17, .2, .18, 1), dab(.26, 1.06, .3, .06, .045, .08, 3), dab(-.26, 1.06, .3, .06, .045, .08, 3)] },
  monkey: { scale: 1, gait: 'run', style: 'punch', fur: .08, palette: ['#7b4a2d', '#f1c79b', '#5b331d'], eye: [.12, 1.13, .045], mouth: [0, .93, .1, 'u'], nose: [0, 1.02, .035, .024, '#5b331d'], pouch: true,
    bones: { ...MO.bones, ...ears(.36, 1.1, 0), tail: ['body', 0, .36, -.22], tail2: ['tail', 0, .3, -.62] },
    blobs: [e('body', 0, .52, 0, .27, .34, .25), e('head', 0, 1.1, .02, .36, .34, .33), e('head', 0, .99, .26, .2, .14, .13, 1, .05), ...both('ear', (b, s) => e(b, s * .43, 1.1, -.01, .13, .14, .07)),
      ...MO.arms(1), ...MO.legs(1, .115), c('tail', 0, .36, -.22, 0, .3, -.62, .06, .055), c('tail2', 0, .3, -.62, 0, .62, -.82, .055, .05), c('tail2', 0, .62, -.82, 0, .72, -.64, .05, .045)],
    paint: [dab(.12, 1.13, .3, .15, .16, .16, 1, .7), dab(-.12, 1.13, .3, .15, .16, .16, 1, .7), dab(0, .99, .3, .24, .15, .2, 1, .7), dab(.44, 1.1, .06, .08, .09, .06, 1, .5), dab(-.44, 1.1, .06, .08, .09, .06, 1, .5), dab(0, .5, .25, .16, .24, .14, 1)] },
};
