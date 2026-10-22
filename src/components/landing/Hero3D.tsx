"use client";
import { useEffect, useRef } from "react";
import { BOKSER, FARGE, KANT, MAALELINJER, MERKNADER } from "./bygningsmodell";

/**
 * Three.js-scene for hero: ortografisk snitt av et bygningshjørne med strektegning,
 * myke skygger, målelinjer og merknader som følger modellen. Lastes kun på desktop med
 * WebGL og uten redusert bevegelse (se HeroVisual). `onKlar` kalles når første bilde er tegnet.
 * Tegner bare mens scenen er synlig i vinduet.
 */
export default function Hero3D({ onKlar }: { onKlar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const merkRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let avbrutt = false;
    let rydd = () => {};
    // Brukes av scripts/render-hero.cjs for å lage stillbildet: ingen inngang eller bevegelse
    const stille = document.documentElement.dataset.heroStill === "1";

    import("three").then((THREE) => {
      if (avbrutt) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: stille });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      el.prepend(renderer.domElement);
      renderer.domElement.style.display = "block";

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      camera.position.set(10, 7.2, 11);
      camera.lookAt(0, 1.05, 0);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xd6dde6, 1.9));
      const sol = new THREE.DirectionalLight(0xffffff, 1.6);
      sol.position.set(-3.5, 9, 6.5);
      sol.castShadow = true;
      sol.shadow.mapSize.set(2048, 2048);
      sol.shadow.camera.left = -7; sol.shadow.camera.right = 7;
      sol.shadow.camera.top = 7; sol.shadow.camera.bottom = -7;
      sol.shadow.bias = -0.0004;
      sol.shadow.radius = 4;
      scene.add(sol);

      const modell = new THREE.Group();
      scene.add(modell);

      // Felles materialer per materialtype (færre objekter å rydde)
      const flate = new Map<string, InstanceType<typeof THREE.MeshStandardMaterial>>();
      const strek = new Map<string, InstanceType<typeof THREE.LineBasicMaterial>>();
      const hentFlate = (m: keyof typeof FARGE) => {
        if (!flate.has(m)) {
          flate.set(m, new THREE.MeshStandardMaterial({
            color: FARGE[m],
            roughness: m === "glass" ? 0.15 : 0.92,
            metalness: 0,
            transparent: m === "glass",
            opacity: m === "glass" ? 0.45 : 1,
          }));
        }
        return flate.get(m)!;
      };
      const hentStrek = (m: keyof typeof FARGE) => {
        if (!strek.has(m)) {
          const k = KANT[m] ?? { farge: 0x071b33, opasitet: m === "betong" || m === "xps" ? 0.45 : 0.3 };
          strek.set(m, new THREE.LineBasicMaterial({ color: k.farge, transparent: true, opacity: k.opasitet }));
        }
        return strek.get(m)!;
      };

      for (const b of BOKSER) {
        const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
        const mesh = new THREE.Mesh(geo, hentFlate(b.m));
        mesh.position.set(b.x, b.y, b.z);
        mesh.castShadow = b.m !== "glass";
        mesh.receiveShadow = true;
        mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), hentStrek(b.m)));
        modell.add(mesh);
      }

      const maal = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(MAALELINJER.map((p) => new THREE.Vector3(...p))),
        new THREE.LineBasicMaterial({ color: 0x3563f6, transparent: true, opacity: 0.8 }),
      );
      modell.add(maal);

      // Bakken: kun skygge + diskret rutenett
      const bakke = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.1 }));
      bakke.rotation.x = -Math.PI / 2;
      bakke.position.y = -0.421;
      bakke.receiveShadow = true;
      scene.add(bakke);
      const grid = new THREE.GridHelper(18, 36, 0xc3cdd8, 0xe3e8ee);
      grid.position.y = -0.425;
      scene.add(grid);

      const tilpass = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        const a = w / h, d = 4.25;
        camera.left = -d * a; camera.right = d * a; camera.top = d; camera.bottom = -d;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
      };
      tilpass();
      const ro = new ResizeObserver(tilpass);
      ro.observe(el);

      // Rolig pendling + litt dybde etter musepekeren
      let pekerX = 0;
      const onPeker = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        pekerX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      };
      if (!stille) window.addEventListener("pointermove", onPeker, { passive: true });

      // Tegn kun når scenen er synlig
      let synlig = true;
      const io = new IntersectionObserver(([e]) => {
        const forrige = synlig;
        synlig = e.isIntersecting;
        if (synlig && !forrige) raf = requestAnimationFrame(tegn);
      });
      io.observe(el);

      const v = new THREE.Vector3();
      let raf = 0, forste = true, rot = 0;
      const start = performance.now();
      const tegn = () => {
        const t = (performance.now() - start) / 1000;
        // Inngang: modellen glir på plass i løpet av ca. 1,2 s
        const inn = stille ? 1 : 1 - Math.pow(1 - Math.min(1, t / 1.2), 3);
        modell.position.y = (1 - inn) * -0.6;
        const mal = stille ? 0 : Math.sin(t * 0.2) * 0.07 + pekerX * 0.06;
        rot += (mal - rot) * 0.05;
        modell.rotation.y = rot;
        renderer.render(scene, camera);

        // Merknader: projiser 3D-punkt til skjerm
        const w = el.clientWidth, h = el.clientHeight;
        MERKNADER.forEach((m, i) => {
          const span = merkRef.current[i];
          if (!span) return;
          v.set(...m.p).applyMatrix4(modell.matrixWorld).project(camera);
          span.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -50%)`;
          span.style.opacity = String(Math.max(0, (inn - 0.6) / 0.4));
        });

        if (forste) { forste = false; onKlar(); }
        if (synlig && !stille) raf = requestAnimationFrame(tegn);
      };
      tegn();

      rydd = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        window.removeEventListener("pointermove", onPeker);
        scene.traverse((o) => {
          const obj = o as { geometry?: { dispose(): void } };
          obj.geometry?.dispose();
        });
        flate.forEach((m) => m.dispose());
        strek.forEach((m) => m.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch(() => { /* WebGL/three feilet: stillbildet blir stående */ });

    return () => { avbrutt = true; rydd(); };
  }, [onKlar]);

  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      {MERKNADER.map((m, i) => (
        <span
          key={m.tekst}
          ref={(n) => { merkRef.current[i] = n; }}
          style={{ opacity: 0 }}
          className={`absolute left-0 top-0 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[0.6875rem] font-semibold num ${
            m.aksent ? "bg-orange text-navy border-orange" : "bg-paper/95 text-navy border-line-strong"
          }`}
        >
          {m.tekst}
        </span>
      ))}
    </div>
  );
}
