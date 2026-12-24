// Bakes every mesh node's WORLD transform into a private copy of its vertices and hangs all mesh nodes under one
// identity root, so join() can merge meshes that share a material. Handles meshes/accessors shared between nodes.
export function bakeToRoot(doc, name) {
  const old = doc.getRoot().listNodes(), root = doc.createNode(name), scene = doc.getRoot().listScenes()[0];
  const jobs = doc.getRoot().listNodes().filter(n => n.getMesh()).map(n => [n, n.getWorldMatrix().slice()]);
  for (const [n, W] of jobs) {
    const src = n.getMesh(), mesh = doc.createMesh(src.getName());
    // normal matrix: inverse transpose of the upper 3×3
    const a = W, det = a[0] * (a[5] * a[10] - a[6] * a[9]) - a[4] * (a[1] * a[10] - a[2] * a[9]) + a[8] * (a[1] * a[6] - a[2] * a[5]);
    const N = [(a[5] * a[10] - a[6] * a[9]) / det, -(a[4] * a[10] - a[6] * a[8]) / det, (a[4] * a[9] - a[5] * a[8]) / det,
      -(a[1] * a[10] - a[2] * a[9]) / det, (a[0] * a[10] - a[2] * a[8]) / det, -(a[0] * a[9] - a[1] * a[8]) / det,
      (a[1] * a[6] - a[2] * a[5]) / det, -(a[0] * a[6] - a[2] * a[4]) / det, (a[0] * a[5] - a[1] * a[4]) / det];
    for (const p of src.listPrimitives()) {
      const q = p.clone();
      for (const sem of q.listSemantics()) {
        const acc = q.getAttribute(sem).clone(); q.setAttribute(sem, acc);
        if (sem !== 'POSITION' && sem !== 'NORMAL' && sem !== 'TANGENT') continue;
        acc.setNormalized(false); const out = new Float32Array(acc.getCount() * acc.getElementSize()), v = [];
        for (let i = 0; i < acc.getCount(); i++) {
          acc.getElement(i, v); const [x, y, z] = v, k = i * acc.getElementSize();
          if (sem === 'POSITION') { out[k] = W[0] * x + W[4] * y + W[8] * z + W[12]; out[k + 1] = W[1] * x + W[5] * y + W[9] * z + W[13]; out[k + 2] = W[2] * x + W[6] * y + W[10] * z + W[14]; }
          else {
            let nx, ny, nz;
            if (sem === 'NORMAL') { nx = N[0] * x + N[1] * y + N[2] * z; ny = N[3] * x + N[4] * y + N[5] * z; nz = N[6] * x + N[7] * y + N[8] * z; }
            else { nx = W[0] * x + W[4] * y + W[8] * z; ny = W[1] * x + W[5] * y + W[9] * z; nz = W[2] * x + W[6] * y + W[10] * z; }
            const l = Math.hypot(nx, ny, nz) || 1; out[k] = nx / l; out[k + 1] = ny / l; out[k + 2] = nz / l; if (sem === 'TANGENT') out[k + 3] = v[3];
          }
        }
        acc.setArray(out);
      }
      if (q.getIndices()) {
        const idx = q.getIndices().clone(); q.setIndices(idx);
        if (det < 0) { const arr = Array.from(idx.getArray()); for (let t = 0; t < arr.length; t += 3) [arr[t + 1], arr[t + 2]] = [arr[t + 2], arr[t + 1]]; idx.setArray(new Uint32Array(arr)); } // mirrored: keep the winding
      }
      mesh.addPrimitive(q);
    }
    const leaf = doc.createNode(n.getName()).setMesh(mesh); root.addChild(leaf);
  }
  for (const n of [...scene.listChildren()]) scene.removeChild(n);
  for (const n of old) n.dispose(); // the old hierarchy is fully replaced
  scene.addChild(root);
  return root;
}
