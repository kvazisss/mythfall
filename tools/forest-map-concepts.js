// Preview-only inputs for the existing forest renderer. The playable layout lives in simulation.js.
globalThis.forestConcepts = [
  {
    id: "two_loops", title: "А · Две петли",
    subtitle: "Два обхода вокруг лесных массивов и переходы между ними через центр и север.",
    clearings: [[10,10,6,4.7],[22,8,4.5,3.8],[8,23,4.5,4.4],[19,31,5.7,4.5],[10,34,4.4,4],
      [30,21,6,5.5],[39,9,4.5,4],[51,12,5.2,5],[52,26,4.9,4.4],[40,33,6.8,5]],
    roads: [[0,1,16,6],[1,3,23,20],[3,4,16,37],[4,2,7,30],[2,0,6,15],
      [1,6,31,5],[1,5,28,12],[3,5,24,28],[5,6,36,13],[5,9,35,30],
      [6,7,46,6],[7,8,55,18],[8,9,48,31],[9,6,39,22]],
    ponds: [[5.6,34.8,2.8,2.45]],
    landmarks: [[10,5,"cottage",.85],[17,28,"rune",.87],[38,5,"arch",.75],
      [50,7,"crystal",.72],[56,25,"arch",.75],[43,28,"cottage",.72],[29,14,"crystal",.68]],
  },
  {
    id: "lake", title: "Б · Вокруг озера",
    subtitle: "Большое озеро делит западную часть. Вокруг него можно пройти по северному или южному берегу.",
    clearings: [[8,10,5.4,4.5],[23,7,5.9,4.3],[48,11,7.3,5.5],[8,22,4.6,4.7],[31,21,5.7,5.5],
      [52,22,4.4,4],[10,32,5.5,5],[24,34,5.5,4.8],[48,32,6.7,5.1]],
    roads: [[0,1,14,7],[1,2,37,8],[0,3,5.5,15],[3,6,5.5,29],[6,7,17,36],
      [1,4,32,11],[4,7,32,30],[2,5,54,15],[5,8,54,28],[4,5,42,19],
      [4,8,40,26],[7,8,37,37]],
    ponds: [[20,20.5,6.7,8.5],[22.8,25.9,3.8,4.25],[17.7,15.8,3.4,4.10]],
    landmarks: [[8,5,"cottage",.85],[18,10,"crystal",.64],[48,5,"arch",.77],
      [11,25,"rune",.84],[28,14,"crystal",.75],[54,25,"arch",.66],
      [45,26,"cottage",.80],[51,27,"crystal",.66]],
  },
  {
    id: "three_clearings", title: "В · Три большие поляны",
    subtitle: "Три просторные боевые зоны. Между ними — развилки, короткие переходы и внешний обход.",
    clearings: [[13,13,9.5,7.2],[28,7,3.8,3.3],[46,12,9.2,6.5],[8,27,4.5,3.8],[30,21,4.4,4.4],
      [52,22,3.9,3.1],[18,33,5.9,4.7],[41,32,10,6.3]],
    roads: [[0,1,20,7],[1,2,39,5],[0,3,6,20],[3,6,10,34],[6,7,29,39],
      [2,5,54,16],[5,7,51,29],[0,4,23,20],[4,2,35,15],[4,7,36,28],[4,6,23,24]],
    ponds: [[56.6,35,2.55,3.0]],
    landmarks: [[11,6,"cottage",.94],[22,11,"rune",.84],[46,5,"arch",.88],
      [51,7,"crystal",.66],[30,15,"crystal",.73],[16,28,"arch",.73],
      [44,26,"cottage",.85],[48,26,"rune",.74]],
  },
];

globalThis.buildForestConcept = (game, concept) => {
  const { COLS, ROWS, TILE } = game;
  const forestClearings = concept.clearings;
  const forestRoutes = concept.roads.map(([from,to,cx,cy], i) => {
    const [x0,y0] = forestClearings[from], [x1,y1] = forestClearings[to];
    const points = Array.from({length:45}, (_, j) => {
      const t = j/44, u = 1-t;
      return [u*u*x0+2*u*t*cx+t*t*x1, u*u*y0+2*u*t*cy+t*t*y1];
    });
    return { from,to, points, tread:[112,91,103,84][i%4], clearance:[3.25,2.9,3.1,2.8][i%4] };
  });
  const waterTiles = Uint8Array.from({length:COLS*ROWS}, (_, i) =>
    concept.ponds.some(([x,y,rx,ry]) => ((i%COLS-x)/rx)**2+((Math.floor(i/COLS)-y)/ry)**2<=1));
  const tiles = new Uint8Array(COLS*ROWS);
  function stamp(cx,cy,rx,ry) {
    for (let y=Math.max(2,Math.floor(cy-ry)); y<=Math.min(ROWS-3,cy+ry); y++) {
      for (let x=Math.max(2,Math.floor(cx-rx)); x<=Math.min(COLS-3,cx+rx); x++) {
        const i=y*COLS+x;
        if (!waterTiles[i] && ((x-cx)/rx)**2+((y-cy)/ry)**2<=1) tiles[i]=1;
      }
    }
  }
  for (const clearing of forestClearings) stamp(...clearing);
  for (const route of forestRoutes) for (const [x,y] of route.points) stamp(x,y,route.clearance,route.clearance);

  const start = 21*COLS+30;
  const neighbors=[[-1,0],[1,0],[0,-1],[0,1]];
  const clearForBoss = tiles.map((open, i) => open && [-1,0,1].every(dy => [-1,0,1].every(dx => tiles[i+dy*COLS+dx])));
  function connected(grid) {
    const seen=new Set(), queue=[start];
    while (queue.length) {
      const i=queue.pop();
      if (seen.has(i)||!grid[i]) continue;
      seen.add(i);
      for (const [dx,dy] of neighbors) queue.push(i+dy*COLS+dx);
    }
    return seen;
  }
  if (connected(tiles).size !== tiles.reduce((count,open) => count+open,0)) throw Error(concept.title+": isolated floor");
  const bossFloor=connected(clearForBoss);
  if (!forestClearings.every(([x,y])=>bossFloor.has(y*COLS+x))) throw Error(concept.title+": boss route blocked");

  const props={ cottage:["pilot","forest_prop_cottage"], arch:["pilot","forest_prop_arch"],
    crystal:["pilot","forest_prop_crystal_cyan"], rune:["runeTree",0] };
  const forestLandmarks=concept.landmarks.map(([col,row,kind,scale]) => {
    const [id,index]=props[kind];
    return {col,row,id,index,scale};
  });
  return { tiles,waterTiles,forestClearings,forestRoutes,forestLandmarks,spawn:{x:30.5*TILE,y:21.5*TILE} };
};
