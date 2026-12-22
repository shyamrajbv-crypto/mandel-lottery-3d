// 3D stage, part 5: 2D character cards (unlit + alpha, turned to the camera), camera.
// ---------------- character cards ----------------
const CM = 2.25;
const CARDS = [];
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM).translate(0, CM / 2 - CM * 0.025, 0);
function get_card(i) {
  while (CARDS.length <= i) {
    // 2^-0.45 cancels the exposure, so faces stay pure white
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(2 ** -0.45), transparent: true, alphaTest: 0.02, side: THREE.DoubleSide });
    const o = new THREE.Mesh(cardGeo, m); o.name = `card${CARDS.length}`; o.userData.card = true; o.castShadow = true; o.renderOrder = 2; ROOT.add(o); CARDS.push(o);
  }
  return CARDS[i];
}

// ---------------- camera ----------------
const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 400);
