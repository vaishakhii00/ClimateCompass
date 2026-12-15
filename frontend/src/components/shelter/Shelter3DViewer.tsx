"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DesignVariables } from "@/types";
import { BuildingDimensions, EnvelopeExtras } from "@/types/b2b";
import { Compass, RotateCcw, ZoomIn, ZoomOut, AlertCircle, Loader2, Sun } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface Shelter3DViewerProps {
  design: DesignVariables;
  dimensions?: BuildingDimensions;
  extras?: EnvelopeExtras;
  className?: string;
  showLabels?: boolean;
}

const DEFAULT_DIMS: BuildingDimensions = {
  length_m: 5,
  width_m: 4,
  floor_height_m: 3.0,
  floors: 1,
};

const DEFAULT_EXTRAS: EnvelopeExtras = {
  roof_type: "cool_roof_rcc",
  wall_material_id: "mat_clay_brick",
  floor_type: "slab_on_grade",
  glazing_type: "single_clear_6mm",
  louvre_type: "horizontal_overhang",
  louvre_angle_deg: 15,
  sun_hour: 13,
  sun_season: "summer",
};

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  group.clear();
}

function computeSunVector(hour: number, season: EnvelopeExtras["sun_season"]): THREE.Vector3 {
  const clampedHour = Math.max(6, Math.min(18, hour));
  const t = (clampedHour - 6) / 12; // 0 (6am East) -> 0.5 (noon) -> 1 (6pm West)
  const azimuthAngle = Math.PI * (1 - t); // pi (+X East? let's set +X East, -X West, +Z South)
  const x = Math.cos(azimuthAngle) * 8.5;
  const maxAlt = season === "summer" ? 0.92 : season === "equinox" ? 0.7 : 0.46;
  const sinT = Math.sin(t * Math.PI);
  const y = 1.6 + sinT * 10.5 * maxAlt;
  const zOffset = season === "summer" ? 1.8 : season === "equinox" ? 4.2 : 6.4;
  const z = Math.sin(t * Math.PI) * zOffset + 0.6;
  return new THREE.Vector3(x, y, z);
}

function buildShelterMeshes(
  group: THREE.Group,
  sunGroup: THREE.Group,
  sunLight: THREE.DirectionalLight | null,
  design: DesignVariables,
  dimensions: BuildingDimensions,
  extras: EnvelopeExtras
) {
  disposeGroup(group);
  disposeGroup(sunGroup);

  // Normalize dimensions so any building (5x4m up to 50x40m) fits smoothly inside the orbit view
  const rawL = Math.max(3, Math.min(50, dimensions.length_m));
  const rawW = Math.max(3, Math.min(40, dimensions.width_m));
  const rawH = Math.max(2.4, Math.min(4.5, dimensions.floor_height_m));
  const floors = Math.max(1, Math.min(12, Math.round(dimensions.floors)));

  const maxSpan = Math.max(rawL, rawW);
  const scale = maxSpan > 10 ? 5.6 / maxSpan : 4.4 / Math.max(5, maxSpan);
  const L = Math.max(2.6, rawL * scale);
  const D = Math.max(2.2, rawW * scale);
  const floorH = Math.max(1.0, Math.min(2.6, rawH * Math.min(scale, 0.85)));
  const totalH = floorH * floors;

  const wallThick = 0.14 + (design.wall_insulation_thickness / 150) * 0.14;
  const roofThick =
    (extras.roof_type === "insulated_deck" ? 0.16 : 0.12) +
    (design.roof_insulation_thickness / 150) * 0.24;

  // Wall color by thermal mass class & selected wall material
  let wallHex = 0xc86a3b; // Medium clay brick
  let wallTrimHex = 0x8c3f1d;
  if (design.wall_mass_class === "light" || extras.wall_material_id === "mat_lightweight_drywall") {
    wallHex = 0xd9cbb8;
    wallTrimHex = 0x9e8c74;
  } else if (design.wall_mass_class === "heavy" || extras.wall_material_id === "mat_concrete_heavy") {
    wallHex = 0x64748b;
    wallTrimHex = 0x334155;
  }

  // Roof color by solar absorptance
  const absorpRatio = Math.max(0, Math.min(1, (design.roof_solar_absorptance - 0.3) / 0.6));
  const shade = Math.round(245 - absorpRatio * 185);
  const roofColor = new THREE.Color(`rgb(${shade}, ${shade}, ${Math.min(255, shade + 4)})`);

  // Plinth / Floor material
  const plinthColor =
    extras.floor_type === "terrazzo"
      ? 0xd6d3d1
      : extras.floor_type === "raised_insulated"
      ? 0x64748b
      : 0x94a3b8;

  // Glazing tint
  const glassHex =
    extras.glazing_type === "double_low_e"
      ? 0x0284c7
      : extras.glazing_type === "tinted_solar"
      ? 0x475569
      : 0x38bdf8;
  const glassOpacity = extras.glazing_type === "tinted_solar" ? 0.86 : 0.74;

  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.85, metalness: 0.04 });
  const trimMat = new THREE.MeshStandardMaterial({ color: wallTrimHex, roughness: 0.75, metalness: 0.08 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: plinthColor, roughness: 0.9, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.65, metalness: 0.06 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: glassHex,
    roughness: 0.15,
    metalness: 0.25,
    transparent: true,
    opacity: glassOpacity,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.35 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.7, metalness: 0.05 });
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.8 });

  // 1. Plinth / Floor Base
  const plinthH = extras.floor_type === "raised_insulated" ? 0.28 : 0.18;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(L + 0.34, plinthH, D + 0.34), plinthMat);
  plinth.position.set(0, plinthH / 2, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const floorY = plinthH;

  // 2. Exterior Walls across total building height
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(L, totalH, wallThick), wallMat);
  frontWall.position.set(0, floorY + totalH / 2, D / 2 - wallThick / 2);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  group.add(frontWall);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(L, totalH, wallThick), wallMat);
  backWall.position.set(0, floorY + totalH / 2, -D / 2 + wallThick / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, totalH, D - wallThick * 2), wallMat);
  leftWall.position.set(-L / 2 + wallThick / 2, floorY + totalH / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, totalH, D - wallThick * 2), wallMat);
  rightWall.position.set(L / 2 - wallThick / 2, floorY + totalH / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Corner reveals & inter-floor slab bands
  const cornerGeo = new THREE.BoxGeometry(wallThick * 0.45, totalH, wallThick * 0.45);
  const corners: [number, number][] = [
    [-L / 2, D / 2],
    [L / 2, D / 2],
    [-L / 2, -D / 2],
    [L / 2, -D / 2],
  ];
  corners.forEach(([cx, cz]) => {
    const post = new THREE.Mesh(cornerGeo, trimMat);
    post.position.set(cx, floorY + totalH / 2, cz);
    post.castShadow = true;
    group.add(post);
  });

  for (let f = 1; f < floors; f++) {
    const slabBand = new THREE.Mesh(new THREE.BoxGeometry(L + 0.08, 0.08, D + 0.08), trimMat);
    slabBand.position.set(0, floorY + f * floorH, 0);
    slabBand.castShadow = true;
    group.add(slabBand);
  }

  // 3. Entry Door on Right Wall (+X, ground floor)
  const doorH = Math.min(1.95, floorH * 0.78);
  const doorW = Math.min(0.92, D * 0.3);
  const doorX = L / 2 + 0.015;
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorH + 0.08, doorW + 0.1), frameMat);
  doorFrame.position.set(doorX, floorY + doorH / 2 + 0.02, 0);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.075, doorH, doorW), doorMat);
  doorPanel.position.set(doorX + 0.008, floorY + doorH / 2, 0);
  doorPanel.castShadow = true;
  group.add(doorPanel);

  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), handleMat);
  doorHandle.position.set(doorX + 0.055, floorY + doorH * 0.48, doorW * 0.34);
  group.add(doorHandle);

  // 4. Windows & Shading/Louvres per floor scaled by WWR (5% - 40%)
  const wwrFrac = Math.max(0.05, Math.min(0.4, design.wwr / 100));
  const winW = Math.min(L * 0.78, 1.05 + wwrFrac * (L * 0.85));
  const winH = Math.min(floorH * 0.65, 0.55 + wwrFrac * floorH * 0.72);
  const revealDepth = 0.05 + (design.wall_insulation_thickness / 150) * 0.1;

  const addWindowAssembly = (zSign: 1 | -1, floorIndex: number) => {
    const zBase = zSign * (D / 2);
    const winCenterY = floorY + floorIndex * floorH + floorH * 0.52;

    const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, winH + 0.12, revealDepth), frameMat);
    outerFrame.position.set(0, winCenterY, zBase + zSign * (revealDepth / 2 - 0.01));
    outerFrame.castShadow = true;
    group.add(outerFrame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.03), glassMat);
    glass.position.set(0, winCenterY, zBase + zSign * (revealDepth * 0.6));
    group.add(glass);

    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, winH, 0.05), frameMat);
    mullion.position.set(0, winCenterY, zBase + zSign * (revealDepth * 0.65));
    group.add(mullion);

    // 5. Shading / Louvres
    if (extras.louvre_type !== "none" && design.shading_depth > 0.05) {
      const shadeProj = Math.max(0.14, design.shading_depth * 0.85);
      const tiltRad = ((extras.louvre_angle_deg || 0) * Math.PI) / 180;

      // Top horizontal overhang (horizontal_overhang & egg_crate)
      if (extras.louvre_type === "horizontal_overhang" || extras.louvre_type === "egg_crate") {
        const overhang = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.3, 0.06, shadeProj), frameMat);
        overhang.position.set(0, winCenterY + winH / 2 + 0.08, zBase + zSign * (shadeProj / 2));
        overhang.rotation.x = zSign * tiltRad * 0.35;
        overhang.castShadow = true;
        overhang.receiveShadow = true;
        group.add(overhang);
      }

      // Vertical fins (vertical_fins & egg_crate)
      if (extras.louvre_type === "vertical_fins" || extras.louvre_type === "egg_crate") {
        const finCount = 3;
        for (let i = 0; i < finCount; i++) {
          const fx = -winW / 2 + (winW / (finCount - 1)) * i;
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.045, winH + 0.12, shadeProj * 0.85), frameMat);
          fin.position.set(fx, winCenterY, zBase + zSign * (shadeProj * 0.42));
          fin.rotation.y = tiltRad * 0.5;
          fin.castShadow = true;
          group.add(fin);
        }
      }
    }
  };

  for (let f = 0; f < floors; f++) {
    addWindowAssembly(1, f);
    addWindowAssembly(-1, f);
  }

  // Side ventilation window on Left Wall (-X, ground floor)
  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, Math.min(0.72, floorH * 0.45), Math.min(1.1, D * 0.4)), glassMat);
  sideWin.position.set(-L / 2 - 0.015, floorY + floorH * 0.58, 0);
  group.add(sideWin);

  // 6. Roof Slab
  const roofOverhang = 0.22;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(L + roofOverhang * 2, roofThick, D + roofOverhang * 2),
    roofMat
  );
  roof.position.set(0, floorY + totalH + roofThick / 2, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  if (design.roof_solar_absorptance <= 0.4 || extras.roof_type === "cool_roof_rcc") {
    const coolEdge = new THREE.Mesh(
      new THREE.BoxGeometry(L + roofOverhang * 2 + 0.04, 0.04, D + roofOverhang * 2 + 0.04),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
    );
    coolEdge.position.set(0, floorY + totalH + roofThick + 0.01, 0);
    group.add(coolEdge);
  }

  // 7. Natural Ventilation Airflow Ribbons (>= 5.0 ACH)
  if (design.ventilation_ach >= 5.0) {
    const airMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    const airStream = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 12), airMat);
    airStream.rotation.z = Math.PI / 2;
    airStream.position.set(-L / 2 - 0.72, floorY + floorH * 0.58, 0);
    group.add(airStream);

    const airCone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 12), airMat);
    airCone.rotation.z = -Math.PI / 2;
    airCone.position.set(-L / 2 - 0.14, floorY + floorH * 0.58, 0);
    group.add(airCone);
  }

  // Apply building azimuth orientation
  group.rotation.y = (design.orientation * Math.PI) / 180;

  // 8. Sun Path Trajectory Arc & Live Sun Position
  const pathPoints: THREE.Vector3[] = [];
  for (let h = 6; h <= 18; h += 0.5) {
    pathPoints.push(computeSunVector(h, extras.sun_season));
  }
  const sunCurveGeo = new THREE.BufferGeometry().setFromPoints(pathPoints);
  const sunCurveMat = new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.65 });
  const sunArc = new THREE.Line(sunCurveGeo, sunCurveMat);
  sunGroup.add(sunArc);

  const sunPos = computeSunVector(extras.sun_hour, extras.sun_season);
  const sunSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  );
  sunSphere.position.copy(sunPos);
  sunGroup.add(sunSphere);

  if (sunLight) {
    sunLight.position.copy(sunPos.clone().multiplyScalar(1.15));
  }
}

export const Shelter3DViewer: React.FC<Shelter3DViewerProps> = ({
  design,
  dimensions = DEFAULT_DIMS,
  extras = DEFAULT_EXTRAS,
  className = "",
  showLabels = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const shelterGroupRef = useRef<THREE.Group | null>(null);
  const sunGroupRef = useRef<THREE.Group | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);

  const [isReady, setIsReady] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const shelterGroup = new THREE.Group();
    const sunGroup = new THREE.Group();
    shelterGroupRef.current = shelterGroup;
    sunGroupRef.current = sunGroup;

    const init = () => {
      try {
        if (typeof window === "undefined" || !window.WebGLRenderingContext) {
          setRenderError("3D WebGL view is not supported in this browser.");
          return;
        }

        const rect = container.getBoundingClientRect();
        const width = Math.max(280, Math.round(rect.width || 480));
        const height = Math.max(240, Math.round(rect.height || 300));

        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        renderer.domElement.style.display = "block";
        renderer.domElement.style.touchAction = "none";
        renderer.domElement.setAttribute("aria-label", "Interactive 3D home model canvas");

        container.innerHTML = "";
        container.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 140);
        camera.position.set(8.8, 6.2, 10.0);
        cameraRef.current = camera;

        controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 1.5, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.enablePan = false;
        controls.minDistance = 4.5;
        controls.maxDistance = 24;
        controls.minPolarAngle = 0.18;
        controls.maxPolarAngle = Math.PI / 2 - 0.04;
        controls.update();
        controlsRef.current = controls;

        const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 0.9);
        scene.add(hemiLight);

        const ambient = new THREE.AmbientLight(0xffffff, 0.35);
        scene.add(ambient);

        const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 1024;
        sunLight.shadow.mapSize.height = 1024;
        sunLight.shadow.camera.near = 1;
        sunLight.shadow.camera.far = 40;
        sunLight.shadow.camera.left = -8;
        sunLight.shadow.camera.right = 8;
        sunLight.shadow.camera.top = 8;
        sunLight.shadow.camera.bottom = -8;
        sunLight.shadow.bias = -0.0005;
        scene.add(sunLight);
        sunLightRef.current = sunLight;

        const ground = new THREE.Mesh(
          new THREE.CircleGeometry(6.2, 48),
          new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.95,
            metalness: 0.02,
            transparent: true,
            opacity: 0.42,
          })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = 0;
        ground.receiveShadow = true;
        scene.add(ground);

        const compassRing = new THREE.Mesh(
          new THREE.RingGeometry(4.5, 4.62, 64),
          new THREE.MeshBasicMaterial({
            color: 0x0f766e,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
          })
        );
        compassRing.rotation.x = -Math.PI / 2;
        compassRing.position.y = 0.01;
        scene.add(compassRing);

        const northArrow = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.4, 4),
          new THREE.MeshBasicMaterial({ color: 0x0f766e })
        );
        northArrow.rotation.x = -Math.PI / 2;
        northArrow.position.set(0, 0.03, -4.85);
        scene.add(northArrow);

        buildShelterMeshes(shelterGroup, sunGroup, sunLight, design, dimensions, extras);
        scene.add(shelterGroup);
        scene.add(sunGroup);

        resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const w = Math.max(240, Math.round(entry.contentRect.width));
            const h = Math.max(220, Math.round(entry.contentRect.height));
            if (renderer && camera) {
              camera.aspect = w / h;
              camera.updateProjectionMatrix();
              renderer.setSize(w, h);
            }
          }
        });
        resizeObserver.observe(container);

        let notifiedReady = false;
        const animate = () => {
          animationId = requestAnimationFrame(animate);
          controls?.update();
          renderer?.render(scene, camera);
          if (!notifiedReady) {
            notifiedReady = true;
            setIsReady(true);
          }
        };
        animate();
      } catch {
        setRenderError("Could not start the 3D WebGL view on this device.");
      }
    };

    const rafInit = requestAnimationFrame(init);

    return () => {
      cancelAnimationFrame(rafInit);
      cancelAnimationFrame(animationId);
      resizeObserver?.disconnect();
      controls?.dispose();
      disposeGroup(shelterGroup);
      disposeGroup(sunGroup);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
      rendererRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      shelterGroupRef.current = null;
      sunGroupRef.current = null;
      sunLightRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey]);

  useEffect(() => {
    if (shelterGroupRef.current && sunGroupRef.current) {
      buildShelterMeshes(
        shelterGroupRef.current,
        sunGroupRef.current,
        sunLightRef.current,
        design,
        dimensions,
        extras
      );
    }
  }, [design, dimensions, extras]);

  const handleZoom = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = Math.max(4.5, Math.min(24, offset.length() * factor));
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  };

  const resetView = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.set(8.8, 6.2, 10.0);
    controls.target.set(0, 1.5, 0);
    controls.update();
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm ${className}`}
    >
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[var(--line)] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">Illustrative 3D home (not to scale)</Badge>
          <span className="text-[11px] text-[var(--ink-2)] hidden sm:inline">
            Sun path &amp; shadows active · Drag to orbit
          </span>
        </div>

        <div className="flex items-center space-x-1">
          <button
            type="button"
            onClick={() => handleZoom(1.18)}
            className="p-1.5 rounded-[6px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)] transition"
            title="Zoom out"
            aria-label="Zoom out 3D model"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.84)}
            className="p-1.5 rounded-[6px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)] transition"
            title="Zoom in"
            aria-label="Zoom in 3D model"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            className="px-2 py-1.5 rounded-[6px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)] transition flex items-center space-x-1"
            title="Reset 3D camera angle"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="text-[11px]">Reset</span>
          </button>
        </div>
      </div>

      <div className="relative w-full h-[270px] sm:h-[320px] md:h-[350px] rounded-[8px] bg-gradient-to-b from-[var(--surface-2)]/50 to-[var(--surface-2)]/90 border border-[var(--line)] overflow-hidden">
        {!isReady && !renderError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-[var(--ink-2)] bg-[var(--surface-2)]/80 z-10 pointer-events-none">
            <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none text-[var(--primary)]" />
            <span>Loading 3D home model...</span>
          </div>
        )}

        {renderError ? (
          <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 space-y-3" role="alert">
            <AlertCircle className="w-7 h-7 text-[var(--warn)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--ink)]">3D preview could not load</p>
            <p className="text-xs text-[var(--ink-2)] max-w-xs">
              {renderError} Your slider changes still update the comfort and energy estimates below.
            </p>
            <button
              type="button"
              onClick={() => {
                setRenderError(null);
                setIsReady(false);
                setRetryKey((k) => k + 1);
              }}
              className="min-h-[44px] px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry 3D preview</span>
            </button>
          </div>
        ) : (
          <div
            ref={containerRef}
            className="w-full h-full cursor-grab active:cursor-grabbing"
            title="Drag to rotate 360° or scroll/pinch to zoom"
          />
        )}

        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
          <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)]/90 backdrop-blur-sm border border-[var(--line)] text-xs tabular-nums text-[var(--ink)] shadow-sm">
            <div
              className="w-4 h-4 flex items-center justify-center transition-transform duration-100"
              style={{ transform: `rotate(${design.orientation}deg)` }}
            >
              <Compass className="w-4 h-4 text-[var(--primary)]" />
            </div>
            <span className="font-medium">{design.orientation}° Facing</span>
          </div>

          <div className="flex items-center space-x-1 px-2.5 py-1 rounded-[6px] bg-[var(--surface)]/90 backdrop-blur-sm border border-[var(--line)] text-xs tabular-nums text-[var(--ink)] shadow-sm">
            <Sun className="w-3.5 h-3.5 text-[var(--warn)]" />
            <span>
              {extras.sun_hour}:00 ({extras.sun_season})
            </span>
          </div>
        </div>
      </div>

      {showLabels && (
        <div className="w-full mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Footprint</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {dimensions.length_m}×{dimensions.width_m}m · {dimensions.floors}F
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Walls</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.wall_insulation_thickness} mm · <span className="capitalize">{design.wall_mass_class}</span>
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Windows &amp; Louvres</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.wwr}% · {design.shading_depth.toFixed(2)} m
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Roof Finish</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.roof_solar_absorptance <= 0.4 ? "Cool reflective" : "Standard"} ({design.roof_solar_absorptance.toFixed(2)})
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Shelter3DViewer;
