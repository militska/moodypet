export function paint(canvas) {
  const ctx = canvas.getContext('2d')
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function oval(x, y, w, h, color) {
    for (let i = -h; i <= h; i++) {
      const r = Math.round(w * Math.sqrt(1 - (i / h) ** 2))
      rect(x - r, y + i, r * 2 + 1, 1, color)
    }
  }
  let seed = 924
  const rand = (n) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n)
  rect(0, 0, 256, 112, '#86d6ff')
  for (let i = 0; i < 8; i++)
    rect(0, 9 * i, 256, 9, 'rgba(231,253,255,' + i * 0.085 + ')')
  for (const [x, y, k] of [
    [-8, 37, 2],
    [61, 21, 1],
    [167, 33, 1],
    [212, 43, 2],
    [102, 42, 1],
  ]) {
    for (const d of [2, 0]) {
      const c = d ? '#d4f3ff' : '#fffef4'
      for (const [a, b, r] of [
        [0, 0, 4],
        [6, -2, 6],
        [13, 0, 4],
        [18, 1, 2],
      ]) {
        oval(x + a * k, y + b * k + d, r * k, r * k, c)
      }
      rect(x - 4 * k, y + d, 24 * k, 4 * k, c)
    }
  }
  for (let x = -20; x < 300; x += 29) {
    const h = 15 + rand(19)
    oval(x, 80, 33, h, '#83d6bb')
    oval(x - 5, 80, 29, h, '#9be1c0')
  }
  for (let x = 0; x < 264; x += 6) {
    let y = 57 + rand(12)
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 8; i++) {
        const r = Math.floor(i / 2) + j
        rect(x - r, y + i + j * 4, 2 * r + 1, 1, '#5abb9b')
      }
    }
  }
  rect(0, 74, 256, 38, '#aee66b')
  rect(0, 78, 256, 3, '#cef285')
  for (let i = 0; i < 180; i++) {
    const y = 76 + rand(36)
    rect(rand(256), y, rand(6) + 1, 1, rand(2) ? '#c9f183' : '#96db62')
  }
  function bush(x, y, r) {
    for (const [offset, color] of [
      [0, '#428d69'],
      [-2, '#69bf65'],
      [-5, '#90d959'],
    ]) {
      oval(x, y + offset, r, r - 2, color)
    }
    rect(x - 4, y - r, 4, 2, '#c2ed70')
    rect(x, y - r - 2, 3, 2, '#c2ed70')
  }
  for (const x of [9, 249]) {
    rect(x - 5, 44, 11, 37, '#91563e')
    rect(x - 3, 55, 5, 24, '#bd7850')
    for (const [a, b, r] of [
      [-14, 46, 15],
      [14, 46, 15],
      [0, 41, 20],
      [-8, 29, 14],
      [7, 27, 14],
    ])
      bush(x + a, b, r)
  }
  for (let x = -3; x < 264; x += 9) {
    const r =
      5 + rand(6) + Math.max(0, 6 - Math.floor(Math.min(x, 256 - x) / 8))
    bush(x, 77 - Math.floor(r / 3), r)
  }
  for (let i = 0; i < 42; i++) {
    const x = rand(256),
      y = 86 + rand(26)
    if (Math.abs(x - 128) < 38) continue
    rect(x, y, 3, 1, '#77bd4e')
    rect(x - 1, y - 1, 1, 1, '#77bd4e')
    rect(x + 2, y - 2, 1, 2, '#77bd4e')
    if (i % 3 === 0) {
      const c = ['#fffdf0', '#ff92a7', '#ffdf50'][rand(3)]
      rect(x, y - 4, 1, 4, '#489759')
      rect(x - 2, y - 5, 5, 2, c)
      rect(x - 1, y - 6, 3, 4, c)
      rect(x, y - 5, 1, 2, '#ff953e')
    }
  }
  for (const x of [0, 15, 236, 253]) bush(x, 117, 12 + rand(9))
  oval(128, 95, 28, 3, '#80c653')
}
