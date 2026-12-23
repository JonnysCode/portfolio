// The twelve golden acorns: where they hang (x, z, and `up` above whatever is
// underneath: ground, deck, jetty, water). `up` > 1.6 needs a toadstool.
export const ACORNS = [
  { x: 11.6, z: 5.05, up: 1.0, hint: 'on top of the bridge' },
  { x: 7.9, z: 18.7, up: 1.15, hint: 'just past the end of the jetty' },
  { x: 11.2, z: 19.6, up: 0.55, hint: 'among the lily pads' },
  { x: -4.5, z: 11.2, up: 0.6, hint: 'inside the fairy ring' },
  { x: 0.4, z: -11.6, up: 0.6, hint: 'behind the Great Oak' },
  { x: -10.6, z: -5.2, up: 2.5, hint: 'high above a springy toadstool, in the west' },
  { x: -20.9, z: 6.4, up: 0.6, hint: 'in front of the Wohnatelier' },
  { x: -16.6, z: -1.4, up: 0.6, hint: 'round the back of the cottage' },
  { x: 21.6, z: 5.0, up: 0.6, hint: 'behind the Velowerkstatt' },
  { x: 13.2, z: -8.6, up: 0.6, hint: 'where the waterfall lands' },
  { x: 6.6, z: 13.4, up: 2.5, hint: 'high above a springy toadstool, by the stream' },
  { x: -1.4, z: 22.4, up: 2.5, hint: 'high above a springy toadstool, on the way out of the glen' },
];

/** Springy toadstools (ride over one and hold on to your hat). */
export const TOADSTOOLS = [
  { x: -10.6, z: -3.6, s: 1.1 },
  { x: 6.2, z: 12.0, s: 1.05 },
  { x: -0.5, z: 21.0, s: 1.1 },
  { x: 8.6, z: -7.4, s: 1.2 },
  { x: -9.2, z: 13.6, s: 1.0 },
  { x: 19.4, z: 12.6, s: 1.0 },
];

/** The lap of the glen: ride through the hoops in this order (the first is start and finish). */
export const LAP = [
  { x: 0.2, z: 10.2 },
  { x: 5.6, z: 6.4 },
  { x: 11.6, z: 5.05 },
  { x: 16.4, z: 3.2 },
  { x: 17.2, z: -4.2 },
  { x: 9.4, z: -6.0 },
  { x: 0.2, z: -12.4 },
  { x: -9.6, z: -7.4 },
  { x: -9.2, z: 1.6 },
  { x: -6.4, z: 8.2 },
];
export const MEDALS = [
  { name: 'gold', s: 24 },
  { name: 'silver', s: 30 },
  { name: 'bronze', s: 40 },
];
