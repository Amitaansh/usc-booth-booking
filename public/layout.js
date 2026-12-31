// The floor plan, in the pixels of the plan Logistics sent (33.3 px = 1 metre).
// This is the starting layout. Once USC saves changes on the USC page, the saved version is used instead.
const xs = [970, 1065, 1161, 1257, 1353, 1449, 1545], out = [];
const add = (id, x, y, a, f, tier, w = 86, h = 43) => out.push({ id, x, y, a, f, tier, w, h }); // a = turn in degrees, f = side the visitors stand on
const row = (n, y, f) => xs.forEach((x, i) => add('T' + (n + i), x, y, 0, f, 'standard'));
row(1, 531, -1); row(8, 787, 1); row(15, 883, -1);
[['T22', 481, 559], ['T23', 549, 492], ['T24', 616, 425], ['T25', 684, 357]].forEach(b => add(...b, -45, 1, 'standard'));
[['T26', 540, 617], ['T27', 607, 549], ['T28', 674, 482], ['T29', 745, 413]].forEach(b => add(...b, -45, -1, 'standard'));
add('S1', 970, 585, 0, 1, 'silver'); add('S2', 1545, 585, 0, 1, 'silver'); add('S3', 970, 733, 0, -1, 'silver'); add('S4', 1545, 733, 0, -1, 'silver');
add('G1', 1148, 585, 0, 1, 'gold', 172); add('G2', 1367, 585, 0, 1, 'gold', 172); add('G3', 1148, 733, 0, -1, 'gold', 172); add('G4', 1367, 733, 0, -1, 'gold', 172);
// Registration counters: shown, never bookable.
add('R1', 606, 815, 45, -1, 'usc'); add('R2', 681, 892, 45, -1, 'usc'); add('R3', 761, 973, 45, -1, 'usc'); add('R4', 771, 336, 45, 1, 'usc');
export const LAYOUT = out;
