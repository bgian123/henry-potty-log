// Public, anonymized site shapes — plain (East-meters, North-meters) offsets from an
// arbitrary local origin. There is no lat/lon or reference point here, so this file
// cannot be used to reconstruct the real-world address; that math lives only in the
// Cloudflare Worker, whose source is never shipped to visitors.
window.SiteShapes = {
  GREEN: [
    [-5.637669072917792, 5.2171948000360135],
    [-6.824252544137463, -3.6107736106113792],
    [5.530059182360335, -5.34576112776425],
    [6.717964011591971, 3.234830382702711],
  ],
  PLANTER: [
    [1.5622691946072886, 1.1922885253666098],
    [-1.0231464723352581, 1.611441591878593],
    [-1.4422995388472417, -0.973974075063954],
    [1.1431161280953057, -1.393127141575937],
  ],
  WALL_A: [
    [6.717964011591971, 3.234830382702711],
    [5.530059182360335, -5.34576112776425],
  ],
  WALL_B: [
    [-5.637669072917792, 5.2171948000360135],
    [-6.824252544137463, -3.6107736106113792],
  ],
  WALL_C: [
    [-6.824252544137463, -3.6107736106113792],
    [5.530059182360335, -5.34576112776425],
  ],
};

window.SiteGeometryHelpers = (function () {
  function pointInPolygon(pt, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      const intersect = yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }
  function isInsideGreen(xy) {
    return pointInPolygon(xy, window.SiteShapes.GREEN) && !pointInPolygon(xy, window.SiteShapes.PLANTER);
  }
  return { pointInPolygon, isInsideGreen };
})();
