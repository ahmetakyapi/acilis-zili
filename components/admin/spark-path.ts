/** Aynı örnek dizisinden çizgi ve dolguyu çıkarır. Eksik gözlemin
 * iki yanını birleştirmek, ölçülmemiş güne de değer atardı. */
export function sparkPath(values: readonly (number | null)[], split: number, height: number) {
  const data = values.map(value => value !== null && Number.isFinite(value) && value >= 0 ? value : null);
  const nums = data.filter((v): v is number => v !== null);
  if (nums.length < 2) return null;
  const max = Math.max(...nums, 1);
  const x = (i: number) => (i / (data.length - 1)) * 100;
  // Üstte ve altta 2 birim pay. Çizgi kutunun kenarına yapışmasın.
  const y = (v: number) => height - 2 - (v / max) * (height - 4);
  const s = Math.min(Math.max(split, 0), data.length - 1);
  const points = data.map((v, i) => v === null ? null : { x: x(i).toFixed(2), y: y(v).toFixed(2) });

  function paths(from: number, to: number) {
    let line = "";
    let area = "";
    for (let i = from; i <= to; i++) {
      const point = points[i];
      if (!point) continue;
      const start = i === from || !points[i - 1];
      const end = i === to || !points[i + 1];
      const xy = `${point.x},${point.y}`;
      line += (start ? "M" : "L") + xy;
      // Güncel pencerenin altı açık bir alan. Yalnız kesintisiz iki
      // gözlem arasında alan var, tek başına bir noktanın altında yok.
      if (start && end) continue;
      if (start) area += `M${point.x},${height}`;
      area += "L" + xy;
      if (end) area += `L${point.x},${height}Z`;
    }
    return { line, area };
  }
  const lastIndex = data.findLastIndex(value => value !== null);
  const { line: curr, area } = paths(s, data.length - 1);
  return {
    prev: paths(0, s).line, curr, area,
    splitX: x(s), lastX: x(lastIndex), lastY: y(nums[nums.length - 1]),
  };
}
