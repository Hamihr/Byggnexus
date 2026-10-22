"use client";
import { useEffect, useRef } from "react";
import { BOKSER, FARGE, MAALELINJER, MERKNADER } from "./bygningsmodell";

/**
 * Three.js-scene for hero: ortografisk «arkitektmodell» med kantlinjer, målelinjer og
 * merknader som følger modellen. Lastes kun på desktop med WebGL og uten redusert bevegelse
 * (se HeroVisual). `onKlar` kalles når første bilde er tegnet.
 */
export default function Hero3D({ onKlar }: { onKlar: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const merkRef = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let avbrutt = false;
    let rydd = () => {};

    import("three").then((THREE) => {
      if (avbrutt) return;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      el.prepend(renderer.domElement);
      renderer.domElement.style.display = "block";

      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      camera.position.set(10, 7.5, 10);
      camera.lookAt(0, 2.1, 0);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xdfe6f0, 2.4));
      const sol = new THREE.DirectionalLight(0xffffff, 1.4);
      sol.position.set(6, 10, 3);
      scene.add(sol);

      const modell = new THREE.Group();
      scene.add(modell);

      for (const b of BOKSER) {
        const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
        const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: FARGE[b.m] }));
        mesh.position.set(b.x, b.y, b.z);
        const aksent = b.m === "bjelke";
        const kant = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo),
          new THREE.LineBasicMaterial({ color: aksent ? 0xc44a00 : 0x071b33, transparent: true, opacity: aksent ? 0.9 : b.m === "betong" ? 0.55 : 0.32 }),
        );
        mesh.add(kant);
        modell.add(mesh);
      }

      const maal = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(MAALELINJER.map((p) => new THREE.Vector3(...p))),
        new THREE.LineBasicMaterial({ color: 0x3563f6, transparent: true, opacity: 0.85 }),
      );
      modell.add(maal);

      const grid = new THREE.GridHelper(16, 32, 0xc9d3e1, 0xe6ecf4);
      grid.position.y = -0.12;
      scene.add(grid);

      const tilpass = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        const a = w / h, d = 4.6;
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
        pekerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
      };
      window.addEventListener("pointermove", onPeker, { passive: true });

      const v = new THREE.Vector3();
      let raf = 0, forste = true, rot = 0;
      const start = performance.now();
      const tegn = () => {
        const t = (performance.now() - start) / 1000;
        const mal = Math.sin(t * 0.22) * 0.1 + pekerX * 0.08;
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
        });

        if (forste) { forste = false; onKlar(); }
        raf = requestAnimationFrame(tegn);
      };
      tegn();

      rydd = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        window.removeEventListener("pointermove", onPeker);
        scene.traverse((o) => {
          const obj = o as { geometry?: { dispose(): void }; material?: { dispose(): void } };
          obj.geometry?.dispose();
          obj.material?.dispose();
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    }).catch(() => { /* WebGL/three feilet: SVG-reserven blir stående */ });

    return () => { avbrutt = true; rydd(); };
  }, [onKlar]);

  return (
    <div ref={ref} className="absolute inset-0" aria-hidden>
      {MERKNADER.map((m, i) => (
        <span
          key={m.tekst}
          ref={(n) => { merkRef.current[i] = n; }}
          className={`absolute left-0 top-0 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[0.6875rem] font-semibold num shadow-card ${
            m.aksent ? "bg-orange text-navy border-orange" : "bg-paper/95 text-navy border-line"
          }`}
        >
          {m.tekst}
        </span>
      ))}
    </div>
  );
}
