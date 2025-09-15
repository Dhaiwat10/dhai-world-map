import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import ThreeGlobe from "three-globe";
import { feature } from "topojson-client";
import countriesTopoUrl from "world-atlas/countries-110m.json?url";
import { visitedCountries } from "./data/visitedCountries.js";

const toFlagEmoji = (code = "") => {
  if (!code || code.length !== 2) return "";
  const base = 127397;
  return code
    .toUpperCase()
    .split("")
    .map((char) => String.fromCodePoint(base + char.charCodeAt(0)))
    .join("");
};

const visitedEntries = visitedCountries.map((entry) => ({
  ...entry,
  flag: entry.flag ?? toFlagEmoji(entry.code)
}));

const visitedLookup = new Map(
  visitedEntries.map((entry) => [(entry.atlasName ?? entry.name), entry])
);

const FLAG_TEXTURE_BASE = "https://flagcdn.com/w160";
function App() {
  const globeRef = useRef(null);

  useEffect(() => {
    if (!globeRef.current) {
      return undefined;
    }

    const container = globeRef.current;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#020409");

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    const initialWidth = container.clientWidth || window.innerWidth;
    const initialHeight = container.clientHeight || window.innerHeight;
    renderer.setSize(initialWidth, initialHeight);
    container.appendChild(renderer.domElement);

    const createdMaterials = [];
    const createdTextures = [];

    const loadFlagMaterials = () => {
      const loader = new THREE.TextureLoader();
      if (loader.setCrossOrigin) {
        loader.setCrossOrigin("anonymous");
      }
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy?.() ?? 0;

      return Promise.all(
        visitedEntries.map(
          (entry) =>
            new Promise((resolve) => {
              const url = `${FLAG_TEXTURE_BASE}/${entry.code.toLowerCase()}.png`;
              loader.load(
                url,
                (texture) => {
                  texture.colorSpace = THREE.SRGBColorSpace;
                  if (maxAnisotropy > 0) {
                    texture.anisotropy = Math.min(maxAnisotropy, 8);
                  }
                  createdTextures.push(texture);
                  const material = new THREE.MeshPhongMaterial({
                    map: texture,
                    emissive: new THREE.Color("#0f172a"),
                    emissiveIntensity: 0.18
                  });
                  createdMaterials.push(material);
                  resolve([entry.code, material]);
                },
                undefined,
                () => {
                  resolve([entry.code, null]);
                }
              );
            })
        )
      ).then((pairs) => {
        const map = new Map();
        pairs.forEach(([code, material]) => {
          if (material) {
            map.set(code, material);
          }
        });
        return map;
      });
    };

    const fallbackVisitedMaterial = new THREE.MeshPhongMaterial({
      color: new THREE.Color("#f97316"),
      emissive: new THREE.Color("#7c2d12"),
      emissiveIntensity: 0.22
    });
    const unvisitedMaterial = new THREE.MeshPhongMaterial({
      color: new THREE.Color("#0f172a"),
      transparent: true,
      opacity: 0.45
    });

    createdMaterials.push(fallbackVisitedMaterial, unvisitedMaterial);

    const camera = new THREE.PerspectiveCamera(45, initialWidth / initialHeight, 0.1, 1000);
    camera.position.set(0, 0, 260);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 140;
    controls.maxDistance = 360;
    controls.enablePan = false;
    controls.autoRotate = false;

    const globe = new ThreeGlobe({ waitForGlobeReady: true, animateIn: true });
    const material = globe.globeMaterial();
    material.color = new THREE.Color("#0d548c");
    material.emissive = new THREE.Color("#0a3563");
    material.emissiveIntensity = 0.35;
    scene.add(globe);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 1.1);
    directionalLight.position.set(200, 400, 200);
    scene.add(ambientLight);
    scene.add(directionalLight);

    let isActive = true;

    const loadGlobeData = async () => {
      try {
        const flagMaterialsPromise = loadFlagMaterials();
        const response = await fetch(countriesTopoUrl);
        if (!response.ok) {
          throw new Error(`Failed to load countries topojson: ${response.status}`);
        }
        const topojson = await response.json();
        const flagMaterials = await flagMaterialsPromise;
        if (!isActive) return;

        const countries = feature(topojson, topojson.objects.countries).features;
        const polygons = countries.map((country) => {
          const atlasName = country.properties?.name ?? "";
          const visitedRecord = visitedLookup.get(atlasName) ?? null;
          const flagMaterial = visitedRecord ? flagMaterials.get(visitedRecord.code) ?? null : null;

          return {
            ...country,
            atlasName,
            visited: Boolean(visitedRecord),
            visitedRecord,
            flagMaterial
          };
        });

        globe
          .polygonsData(polygons)
          .polygonCapMaterial((d) => {
            if (d.flagMaterial) {
              return d.flagMaterial;
            }
            return d.visited ? fallbackVisitedMaterial : unvisitedMaterial;
          })
          .polygonSideColor((d) => (d.visited ? "rgba(255, 255, 255, 0.65)" : "rgba(15, 23, 42, 0.55)"))
          .polygonStrokeColor((d) => (d.visited ? "rgba(8, 15, 30, 0.9)" : "rgba(148, 163, 184, 0.4)"))
          .polygonAltitude((d) => (d.visited ? 0.03 : 0.006))
          .polygonLabel((d) => {
            const atlasName = d.properties?.name ?? "Unknown";
            const displayName = d.visitedRecord?.name ?? atlasName;
            const flag = d.visitedRecord?.flag ?? "";
            const header = flag ? `${flag} ${displayName}` : displayName;
            return d.visitedRecord ? `<div><strong>${header}</strong><br/>Visited</div>` : header;
          });

        globe
          .labelsData(visitedEntries)
          .labelLat((d) => d.lat)
          .labelLng((d) => d.lng)
          .labelText((d) => `${d.flag ? `${d.flag} ` : ""}${d.name}`.trim())
          .labelColor(() => "rgba(248, 250, 252, 0.92)")
          .labelSize(1.25)
          .labelResolution(2)
          .labelAltitude(0.025)
          .labelDotRadius(0.7);
      } catch (error) {
        console.error('Failed to set up globe data', error);
      }
    };

    loadGlobeData();

    let animationFrame;
    const animate = () => {
      controls.update();
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    };
    animate();

    const handleResize = () => {
      const { clientWidth, clientHeight } = container;
      const width = clientWidth || window.innerWidth;
      const height = clientHeight || window.innerHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    window.addEventListener("resize", handleResize);

    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver?.disconnect();
      isActive = false;
      cancelAnimationFrame(animationFrame);
      controls.dispose();
      createdMaterials.forEach((material) => material.dispose());
      createdTextures.forEach((texture) => texture.dispose());
      renderer.dispose();
      scene.clear();
      container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div className="app-shell">
      <div className="globe-container" ref={globeRef} />
      <div className="ui-overlay">
        <span className="badge">dhai travels</span>
        <h1>World footprints</h1>
        <p>All the countries I have visited.</p>
        <div className="chip-row">
          <span className="chip">{visitedEntries.length} countries</span>
        </div>
      </div>
    </div>
  );
}

export default App;
