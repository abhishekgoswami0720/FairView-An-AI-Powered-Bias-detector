// Compares two ids safely (an id may arrive as a string or inside a { _id } reference).
const idOf = (x) => (x && typeof x === 'object' && x._id !== undefined ? x._id : x);

function sameId(a, b) {
  const x = idOf(a);
  const y = idOf(b);
  return x != null && y != null && String(x).toLowerCase() === String(y).toLowerCase();
}

module.exports = sameId;
