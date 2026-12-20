import { MathUtils } from '../vendor/three.js'

// The suit model is one unrigged mesh. Blend the neck into the collar in its
// local coordinates, always posing from rest so scrubbing or replay never drifts.
export function directChair(actor) {
  const poses = []
  actor.traverse(({ geometry }) => {
    if (!geometry) return
    const { position, normal } = geometry.attributes
    const upper = []
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i)
      if (y < 0.08) continue
      upper.push({
        i,
        x: position.getX(i),
        y: y - 0.63,
        z: position.getZ(i) + 0.026,
        nx: normal.getX(i),
        ny: normal.getY(i),
        nz: normal.getZ(i),
        breath: MathUtils.smoothstep(y, 0.08, 0.56),
        neck: MathUtils.smoothstep(y, 0.59, 0.69),
      })
    }
    poses.push((yaw, pitch, lift) => {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        a = Math.cos(pitch),
        b = Math.sin(pitch)
      for (const { i, x, y, z, nx, ny, nz, breath, neck } of upper) {
        const depth = z * c - x * s,
          nz1 = nz * c - nx * s
        position.setXYZ(
          i,
          x + neck * (x * c + z * s - x),
          y + 0.63 + lift * breath + neck * (y * a - depth * b - y),
          z - 0.026 + neck * (depth * a + y * b - z),
        )
        normal.setXYZ(
          i,
          nx + neck * (nx * c + nz * s - nx),
          ny + neck * (ny * a - nz1 * b - ny),
          nz + neck * (nz1 * a + ny * b - nz),
        )
      }
      position.needsUpdate = normal.needsUpdate = true
    })
  })
  return (time, call = false) => {
    const turn = call ? 0.096 + 0.24 * Math.exp(-3 * time) : 0.063
    const nod = call
      ? 0.073 * Math.exp(-(((time - 2.63) / 0.18) ** 2))
      : 0.085 * Math.exp(-(((time - 0.83) / 0.31) ** 2))
    for (const pose of poses)
      pose(
        turn + 0.028 * Math.sin(time * 1.93),
        nod + 0.022 * Math.sin(time * 4.4),
        0.006 * Math.sin(time * 2.35),
      )
  }
}
