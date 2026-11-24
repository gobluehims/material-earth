/**
 * Groups only symbols that would visibly overlap in the same projected view.
 * Every input record is retained as a group member; counts describe records.
 */
export function groupProjectedSites(points, radius = 10, selectedId = null) {
  const parent = points.map((_, index) => index);
  const find = (index) => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  const unite = (a, b) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };
  const cells = new Map();
  points.forEach((point, index) => {
    const cellX = Math.floor(point.x / radius);
    const cellY = Math.floor(point.y / radius);
    for (let x = cellX - 1; x <= cellX + 1; x++) {
      for (let y = cellY - 1; y <= cellY + 1; y++) {
        const nearby = cells.get(`${point.viewport}:${x}:${y}`) ?? [];
        nearby.forEach((candidate) => {
          const other = points[candidate];
          if (Math.hypot(other.x - point.x, other.y - point.y) <= radius)
            unite(index, candidate);
        });
      }
    }
    const key = `${point.viewport}:${cellX}:${cellY}`;
    cells.set(key, [...(cells.get(key) ?? []), index]);
  });
  const grouped = new Map();
  points.forEach((point, index) => {
    const root = find(index);
    const group = grouped.get(root) ?? {
      key: `${point.viewport}:${point.site.id}`,
      viewport: point.viewport,
      x: point.x,
      y: point.y,
      members: [],
    };
    group.members.push(point.site);
    if (point.site.id === selectedId) {
      group.x = point.x;
      group.y = point.y;
    }
    grouped.set(root, group);
  });
  const groups = [...grouped.values()];
  if (selectedId)
    groups.forEach((group) =>
      group.members.sort((a, b) =>
        a.id === selectedId ? -1 : b.id === selectedId ? 1 : 0,
      ),
    );
  return groups;
}

export function siteKind(type) {
  if (type === "mine") return "mine";
  if (type === "deposit") return "deposit";
  if (type === "occurrence") return "occurrence";
  if (type === "processing facility") return "processing";
  return "record";
}

export const siteKindLabel = {
  mine: "Historical mine",
  deposit: "Deposit / prospect",
  occurrence: "Occurrence",
  processing: "Processing facility",
  record: "Historical record",
};
