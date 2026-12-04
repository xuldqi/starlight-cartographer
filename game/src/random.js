// 种子随机数：mulberry32。同一种子每局生成同一星系，截图可复现。

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  return mulberry32(seed >>> 0);
}

// [min, max) 内的均匀随机数
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// [min, max] 内的均匀随机整数
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// 从数组里随机取一个元素
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
