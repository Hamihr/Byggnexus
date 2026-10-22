"use client";
import { useEffect, useRef } from "react";
import type { Layer } from "@/lib/beregninger/uverdi";
import { KLASSE_STIL, materialKlasse } from "./materialstil";

/**
 * 3D-snitt av konstruksjonen: lagene står fra innside (venstre) til utside (høyre), og hvert
 * ytre lag er trappet tilbake slik at alle lag er synlige. Tykkelsene er proporsjonale
 * (tynne sjikt får en minste synlig tykkelse). Tegner kun ved endring (ingen evig løkke).
 * Dra horisontalt for å rotere. `onFeil` kalles hvis WebGL ikke kan startes.
 */
export default function Veggsnitt3D({
  lag, aktiv, settAktiv, onFeil,
}: {
  lag: Layer[];
  aktiv: number | null;
  settAktiv: (id: number | null) => void;
  onFeil: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const etikettRef = useRef<HTMLSpanElement>(null);
  // API fra scenen til React (oppdatering uten å bygge rendereren på nytt)
  const api = useRef<{ bygg: (l: Layer[]) => void; marker: (id: number | null) => void } | null>(null);
  const settAktivRef = useRef(settAktiv);
  useEffect(() => { settAktivRef.current = settAktiv; }, [settAktiv]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let avbrutt = false;
    let rydd = () => {};

    import("three").then((THREE) => {
      if (avbrutt) return;
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        onFeil();
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.touchAction = "pan-y";
      el.prepend(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      camera.position.set(6, 4.2, 7.5);
      camera.lookAt(0, 0, 0);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xd6dde6, 1.9));
      const sol = new THREE.DirectionalLight(0xffffff, 1.5);
      sol.position.set(-3, 8, 6);
      sol.castShadow = true;
      sol.shadow.mapSize.set(1024, 1024);
      Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
      sol.shadow.bias = -0.0005;
      scene.add(sol);

      const bakke = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.08 }));
      bakke.rotation.x = -Math.PI / 2;
      bakke.receiveShadow = true;
      scene.add(bakke);

      const modell = new THREE.Group();
      scene.add(modell);
      let meshes: { id: number; mesh: InstanceType<typeof THREE.Mesh>; kant: InstanceType<typeof THREE.LineSegments>; topp: InstanceType<typeof THREE.Vector3> }[] = [];
      let aktivId: number | null = null;
      const H = 2.2, D = 2.6, BREDDE = 2.6, MIN = 0.035;

      const tegn = () => {
        renderer.render(scene, camera);
        // Etikett for aktivt lag
        const e = etikettRef.current;
        const m = meshes.find((x) => x.id === aktivId);
        if (e) {
          if (m) {
            const v = m.topp.clone().applyMatrix4(modell.matrixWorld).project(camera);
            e.style.transform = `translate(${((v.x + 1) / 2) * el.clientWidth}px, ${((1 - v.y) / 2) * el.clientHeight}px) translate(-50%, -130%)`;
            e.style.opacity = "1";
          } else e.style.opacity = "0";
        }
      };

      const rydModell = () => {
        for (const m of meshes) {
          m.mesh.geometry.dispose();
          (m.mesh.material as InstanceType<typeof THREE.Material>).dispose();
          m.kant.geometry.dispose();
          (m.kant.material as InstanceType<typeof THREE.Material>).dispose();
        }
        modell.clear();
        meshes = [];
      };

      const marker = (id: number | null) => {
        aktivId = id;
        for (const m of meshes) {
          const på = m.id === id;
          (m.kant.material as InstanceType<typeof THREE.LineBasicMaterial>).color.set(på ? 0xff6500 : 0x071b33);
          (m.kant.material as InstanceType<typeof THREE.LineBasicMaterial>).opacity = på ? 1 : 0.4;
          m.mesh.position.y = (på ? 0.08 : 0) + H / 2;
        }
        tegn();
      };

      const bygg = (liste: Layer[]) => {
        rydModell();
        const tykk = liste.map((l) => (l.material === "Luft" ? 25 : Math.max(0, l.thickness)));
        const sum = tykk.reduce((s, t) => s + t, 0) || 1;
        const bredder = tykk.map((t) => Math.max(MIN, (t / sum) * BREDDE));
        const tot = bredder.reduce((s, b) => s + b, 0);
        const trinn = liste.length > 1 ? Math.min(0.45, (D * 0.6) / (liste.length - 1)) : 0;
        let x = -tot / 2;
        liste.forEach((l, i) => {
          const k = materialKlasse(l.material);
          const b = bredder[i];
          const d = D - i * trinn;
          const geo = new THREE.BoxGeometry(b, H, d);
          const mat = new THREE.MeshStandardMaterial({
            color: KLASSE_STIL[k].fyll3d, roughness: 0.9,
            transparent: k === "luft", opacity: k === "luft" ? 0.35 : 1,
          });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.position.set(x + b / 2, H / 2, -D / 2 + d / 2);
          mesh.castShadow = k !== "luft";
          mesh.receiveShadow = true;
          const kant = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x071b33, transparent: true, opacity: 0.4 }));
          mesh.add(kant);
          (mesh.userData as { id: number }).id = l.id;
          modell.add(mesh);
          meshes.push({ id: l.id, mesh, kant, topp: new THREE.Vector3(x + b / 2, H + 0.1, -D / 2 + d / 2) });
          x += b;
        });
        marker(aktivId);
      };

      const tilpass = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        const a = w / h, s = 1.85;
        Object.assign(camera, { left: -s * a, right: s * a, top: s, bottom: -s });
        camera.position.y = 4.2;
        camera.updateProjectionMatrix();
        camera.lookAt(0, 0.9, 0);
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        tegn();
      };
      const ro = new ResizeObserver(tilpass);
      ro.observe(el);

      // Peker: dra for å rotere, hover for å markere lag
      const ray = new THREE.Raycaster();
      const p = new THREE.Vector2();
      let drar = false, startX = 0, startRot = 0;
      const treff = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(p, camera);
        const t = ray.intersectObjects(meshes.map((m) => m.mesh), false)[0];
        return t ? ((t.object.userData as { id: number }).id ?? null) : null;
      };
      const ned = (e: PointerEvent) => { drar = true; startX = e.clientX; startRot = modell.rotation.y; el.setPointerCapture(e.pointerId); };
      const flytt = (e: PointerEvent) => {
        if (drar) {
          modell.rotation.y = Math.max(-0.7, Math.min(0.7, startRot + (e.clientX - startX) * 0.006));
          tegn();
          return;
        }
        const id = treff(e);
        if (id !== aktivId) settAktivRef.current(id);
      };
      const opp = () => { drar = false; };
      const ut = () => { if (!drar) settAktivRef.current(null); };
      el.addEventListener("pointerdown", ned);
      el.addEventListener("pointermove", flytt);
      el.addEventListener("pointerup", opp);
      el.addEventListener("pointerleave", ut);

      api.current = { bygg, marker };
      tilpass();

      rydd = () => {
        ro.disconnect();
        el.removeEventListener("pointerdown", ned);
        el.removeEventListener("pointermove", flytt);
        el.removeEventListener("pointerup", opp);
        el.removeEventListener("pointerleave", ut);
        rydModell();
        bakke.geometry.dispose();
        (bakke.material as InstanceType<typeof THREE.Material>).dispose();
        renderer.dispose();
        renderer.domElement.remove();
        api.current = null;
      };
    }).catch(() => onFeil());

    return () => { avbrutt = true; rydd(); };
    // onFeil er stabil (useCallback hos forelder)
  }, [onFeil]);

  // Oppdater modell ved endring i lag, og markering ved endring i aktivt lag
  useEffect(() => {
    let id = 0;
    const prov = () => {
      if (api.current) api.current.bygg(lag);
      else id = window.setTimeout(prov, 60);
    };
    prov();
    return () => clearTimeout(id);
  }, [lag]);
  useEffect(() => { api.current?.marker(aktiv); }, [aktiv]);

  const aktivtLag = lag.find((l) => l.id === aktiv);
  const nr = aktivtLag ? lag.indexOf(aktivtLag) + 1 : 0;

  return (
    <div ref={ref} className="relative w-full h-full cursor-grab active:cursor-grabbing select-none" aria-hidden>
      <span
        ref={etikettRef}
        style={{ opacity: 0 }}
        className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-sm bg-navy px-2 py-1 text-[0.6875rem] font-semibold text-white num"
      >
        {aktivtLag ? `${nr}. ${aktivtLag.material}${aktivtLag.material === "Luft" ? "" : ` · ${aktivtLag.thickness} mm`}` : ""}
      </span>
    </div>
  );
}
