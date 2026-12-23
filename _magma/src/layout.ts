export const layouts = [
  { x: 294, y: 288, view: 4, sides: [0, 3, 7] },
  { x: 636, y: 288, view: 0, sides: [1, 7, 4] },
  { x: 294, y: 663, view: 7, sides: [6, 0, 4] },
  { x: 636, y: 663, view: 3, sides: [2, 7, 5] },
  { x: 950, y: 265, view: 1, sides: [5, 3, 0] },
  { x: 1279, y: 265, view: 5, sides: [1, 3, 7] },
  { x: 956, y: 557, view: 2, sides: [6, 3, 7] },
  { x: 956, y: 750, view: 6, sides: [2, 7, 3] },
];
export const groups = [
  { x: 465, y: 470 },
  { x: 1116, y: 256 },
  { x: 978, y: 653 },
];
export const center = (zone: number) =>
  zone < 0 ? { x: 768, y: 512 } : groups[zone];
