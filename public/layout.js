// The floor plan, in the pixels of the plan Logistics sent (2560 wide, 33.3 px = 1 metre).
// Booth positions are measured from "ECE ICF Floorplan.pdf", 1 January 2027: 27 standard, 5 silver, 4 gold doubles.
// This is the starting layout. Once USC saves changes on the USC page, the saved version is used instead.
const xs = [970, 1066, 1162, 1257, 1353, 1449, 1545], out = [];
const add = (id, x, y, a, f, tier, w = 86, h = 43) => out.push({ id, x, y, a, f, tier, w, h }); // a = turn in degrees, f = side the visitors stand on
const row = (n, y, f) => xs.forEach((x, i) => add('T' + (n + i), x, y, 0, f, 'standard'));
row(1, 532, -1); row(8, 788, 1); row(15, 883, -1);
[['T22', 523, 527], ['T23', 591, 459], ['T24', 658, 391]].forEach(b => add(...b, -45, 1, 'standard'));
[['T25', 584, 585], ['T26', 651, 518], ['T27', 719, 450]].forEach(b => add(...b, -45, -1, 'standard'));
add('S1', 953, 585, 0, 1, 'silver'); add('S2', 1266, 585, 0, 1, 'silver'); add('S3', 1581, 585, 0, 1, 'silver'); add('S4', 969, 733, 0, -1, 'silver'); add('S5', 1544, 733, 0, -1, 'silver');
add('G1', 1109, 585, 0, 1, 'gold', 172); add('G2', 1422, 585, 0, 1, 'gold', 172); add('G3', 1147, 733, 0, -1, 'gold', 172); add('G4', 1366, 733, 0, -1, 'gold', 172);
// Registration counters: shown, never bookable.
add('R1', 607, 815, 45, -1, 'usc'); add('R2', 682, 893, 45, -1, 'usc'); add('R3', 762, 972, 45, -1, 'usc'); add('R4', 756, 356, 45, 1, 'usc');
export const LAYOUT = out;
