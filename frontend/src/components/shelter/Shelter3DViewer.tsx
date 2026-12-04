"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DesignVariables } from "@/types";
import { Compass, RotateCcw, ZoomIn, ZoomOut, AlertCircle, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";

interface Shelter3DViewerProps {
  design: DesignVariables;
  className?: string;
  showLabels?: boolean;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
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

function buildShelterMeshes(group: THREE.Group, design: DesignVariables) {
  disposeGroup(group);

  const L = 4.4; // X length (m)
  const D = 3.4; // Z depth (m)
  const H = 2.5; // Wall height (m)

  const wallThick = 0.14 + (design.wall_insulation_thickness / 150) * 0.14;
  const roofThick = 0.12 + (design.roof_insulation_thickness / 150) * 0.26;

  // Wall color by thermal mass class
  let wallHex = 0xc86a3b; // Medium clay brick
  let wallTrimHex = 0x8c3f1d;
  if (design.wall_mass_class === "light") {
    wallHex = 0xd9cbb8; // Light timber / composite
    wallTrimHex = 0x9e8c74;
  } else if (design.wall_mass_class === "heavy") {
    wallHex = 0x64748b; // Heavy concrete
    wallTrimHex = 0x334155;
  }

  // Roof color by solar absorptance (0.30 = cool white, 0.90 = dark bitumen)
  const absorpRatio = Math.max(0, Math.min(1, (design.roof_solar_absorptance - 0.3) / 0.6));
  const shade = Math.round(245 - absorpRatio * 185);
  const roofColor = new THREE.Color(`rgb(${shade}, ${shade}, ${Math.min(255, shade + 4)})`);

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallHex,
    roughness: 0.85,
    metalness: 0.04
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: wallTrimHex,
    roughness: 0.75,
    metalness: 0.08
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.9,
    metalness: 0.05
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    roughness: 0.65,
    metalness: 0.06
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.25,
    transparent: true,
    opacity: 0.78
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.35
  });
  const doorMat = new THREE.MeshStandardMaterial({
    color: 0x7c4a2d,
    roughness: 0.7,
    metalness: 0.05
  });
  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.3,
    metalness: 0.8
  });

  // 1. Concrete Foundation Plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(L + 0.34, 0.18, D + 0.34),
    plinthMat
  );
  plinth.position.set(0, 0.09, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  group.add(plinth);

  const floorY = 0.18;

  // 2. All 4 Exterior Walls (Front, Back, Left, Right)
  // Front wall (+Z)
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallThick), wallMat);
  frontWall.position.set(0, floorY + H / 2, D / 2 - wallThick / 2);
  frontWall.castShadow = true;
  frontWall.receiveShadow = true;
  group.add(frontWall);

  // Back wall (-Z)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(L, H, wallThick), wallMat);
  backWall.position.set(0, floorY + H / 2, -D / 2 + wallThick / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  // Left wall (-X)
  const leftWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, H, D - wallThick * 2),
    wallMat
  );
  leftWall.position.set(-L / 2 + wallThick / 2, floorY + H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  group.add(leftWall);

  // Right wall (+X)
  const rightWall = new THREE.Mesh(
    new THREE.BoxGeometry(wallThick, H, D - wallThick * 2),
    wallMat
  );
  rightWall.position.set(L / 2 - wallThick / 2, floorY + H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Subtle corner wall reveal bands to highlight wall insulation depth
  const cornerGeo = new THREE.BoxGeometry(wallThick * 0.45, H, wallThick * 0.45);
  const corners: [number, number][] = [
    [-L / 2, D / 2],
    [L / 2, D / 2],
    [-L / 2, -D / 2],
    [L / 2, -D / 2]
  ];
  corners.forEach(([cx, cz]) => {
    const post = new THREE.Mesh(cornerGeo, trimMat);
    post.position.set(cx, floorY + H / 2, cz);
    post.castShadow = true;
    group.add(post);
  });

  // 3. Entry Door on Right Wall (+X)
  const doorH = 1.95;
  const doorW = 0.92;
  const doorX = L / 2 + 0.015;
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, doorH + 0.08, doorW + 0.1),
    frameMat
  );
  doorFrame.position.set(doorX, floorY + doorH / 2 + 0.02, 0);
  group.add(doorFrame);

  const doorPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, doorH, doorW),
    doorMat
  );
  doorPanel.position.set(doorX + 0.008, floorY + doorH / 2, 0);
  doorPanel.castShadow = true;
  group.add(doorPanel);

  const doorHandle = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 12),
    handleMat
  );
  doorHandle.position.set(doorX + 0.055, floorY + 0.95, doorW * 0.34);
  group.add(doorHandle);

  // 4. Windows on Front (+Z) and Back (-Z) Walls scaled by WWR (5% - 40%)
  const wwrFrac = Math.max(0.05, Math.min(0.4, design.wwr / 100));
  const winW = 1.15 + wwrFrac * 4.2; // ~1.36 m to ~2.83 m
  const winH = 0.72 + wwrFrac * 1.65; // ~0.80 m to ~1.38 m
  const winCenterY = floorY + 1.28;
  const revealDepth = 0.05 + (design.wall_insulation_thickness / 150) * 0.1;

  const addWindowAssembly = (zSign: 1 | -1) => {
    const zBase = zSign * (D / 2);

    // Outer insulated wall reveal frame
    const outerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(winW + 0.14, winH + 0.14, revealDepth),
      frameMat
    );
    outerFrame.position.set(0, winCenterY, zBase + zSign * (revealDepth / 2 - 0.01));
    outerFrame.castShadow = true;
    group.add(outerFrame);

    // Glass pane
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(winW, winH, 0.03),
      glassMat
    );
    glass.position.set(0, winCenterY, zBase + zSign * (revealDepth * 0.6));
    group.add(glass);

    // Center vertical mullion
    const mullion = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, winH, 0.05),
      frameMat
    );
    mullion.position.set(0, winCenterY, zBase + zSign * (revealDepth * 0.65));
    group.add(mullion);

    // 5. Overhang Shading Projection (0.0 - 1.0 m)
    if (design.shading_depth > 0.05) {
      const shadeProj = Math.max(0.12, design.shading_depth);
      const overhang = new THREE.Mesh(
        new THREE.BoxGeometry(winW + 0.35, 0.07, shadeProj),
        frameMat
      );
      overhang.position.set(
        0,
        winCenterY + winH / 2 + 0.1,
        zBase + zSign * (shadeProj / 2)
      );
      overhang.castShadow = true;
      overhang.receiveShadow = true;
      group.add(overhang);
    }
  };

  addWindowAssembly(1);
  addWindowAssembly(-1);

  // Small side ventilation window on Left Wall (-X)
  const sideWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.72, 1.1),
    glassMat
  );
  sideWin.position.set(-L / 2 - 0.015, floorY + 1.45, 0);
  group.add(sideWin);

  const sideWinFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.82, 1.2),
    frameMat
  );
  sideWinFrame.position.set(-L / 2 - 0.005, floorY + 1.45, 0);
  group.add(sideWinFrame);

  // 6. Roof Slab responding to Roof Insulation Thickness & Solar Absorptance
  const roofOverhang = 0.22;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(L + roofOverhang * 2, roofThick, D + roofOverhang * 2),
    roofMat
  );
  roof.position.set(0, floorY + H + roofThick / 2, 0);
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  // Cool roof subtle highlight trim when absorptance <= 0.40
  if (design.roof_solar_absorptance <= 0.4) {
    const coolEdge = new THREE.Mesh(
      new THREE.BoxGeometry(L + roofOverhang * 2 + 0.04, 0.04, D + roofOverhang * 2 + 0.04),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4 })
    );
    coolEdge.position.set(0, floorY + H + roofThick + 0.01, 0);
    group.add(coolEdge);
  }

  // 7. Natural Ventilation Airflow Ribbons (>= 5.0 ACH)
  if (design.ventilation_ach >= 5.0) {
    const airMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      roughness: 0.3,
      transparent: true,
      opacity: 0.85
    });
    const airStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 1.15, 12),
      airMat
    );
    airStream.rotation.z = Math.PI / 2;
    airStream.position.set(-L / 2 - 0.72, floorY + 1.45, 0);
    group.add(airStream);

    const airCone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 12), airMat);
    airCone.rotation.z = -Math.PI / 2;
    airCone.position.set(-L / 2 - 0.14, floorY + 1.45, 0);
    group.add(airCone);
  }

  // Apply building azimuth orientation
  group.rotation.y = (design.orientation * Math.PI) / 180;
}

export const Shelter3DViewer: React.FC<Shelter3DViewerProps> = ({
  design,
  className = "",
  showLabels = true
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const shelterGroupRef = useRef<THREE.Group | null>(null);

  const [isReady, setIsReady] = useState<boolean>(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState<number>(0);

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let animationId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;
    const shelterGroup = new THREE.Group();
    shelterGroupRef.current = shelterGroup;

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

        // Camera with clean near/far planes & centered framing
        const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
        camera.position.set(7.4, 5.0, 8.2);
        cameraRef.current = camera;

        // OrbitControls with smooth damping, zoom, and touch support
        controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, 1.35, 0);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.enablePan = false;
        controls.minDistance = 4.5;
        controls.maxDistance = 16.5;
        controls.minPolarAngle = 0.2;
        controls.maxPolarAngle = Math.PI / 2 - 0.05;
        controls.update();
        controlsRef.current = controls;

        // Lighting
        const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x64748b, 0.95);
        scene.add(hemiLight);

        const ambient = new THREE.AmbientLight(0xffffff, 0.35);
        scene.add(ambient);

        const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
        sunLight.position.set(7.5, 11, 7.5);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 1024;
        sunLight.shadow.mapSize.height = 1024;
        sunLight.shadow.camera.near = 1;
        sunLight.shadow.camera.far = 30;
        sunLight.shadow.camera.left = -5.5;
        sunLight.shadow.camera.right = 5.5;
        sunLight.shadow.camera.top = 5.5;
        sunLight.shadow.camera.bottom = -5.5;
        sunLight.shadow.bias = -0.0005;
        scene.add(sunLight);

        // Ground disc + subtle orientation ring
        const ground = new THREE.Mesh(
          new THREE.CircleGeometry(4.4, 48),
          new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            roughness: 0.95,
            metalness: 0.02,
            transparent: true,
            opacity: 0.38
          })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = 0;
        ground.receiveShadow = true;
        scene.add(ground);

        const compassRing = new THREE.Mesh(
          new THREE.RingGeometry(3.45, 3.55, 64),
          new THREE.MeshBasicMaterial({
            color: 0x0f766e,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45
          })
        );
        compassRing.rotation.x = -Math.PI / 2;
        compassRing.position.y = 0.01;
        scene.add(compassRing);

        // North marker arrow on ground ring (-Z = North)
        const northArrow = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.36, 4),
          new THREE.MeshBasicMaterial({ color: 0x0f766e })
        );
        northArrow.rotation.x = -Math.PI / 2;
        northArrow.position.set(0, 0.03, -3.72);
        scene.add(northArrow);

        // Build initial shelter geometry
        buildShelterMeshes(shelterGroup, design);
        scene.add(shelterGroup);

        // Responsive ResizeObserver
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryKey]);

  // Update 3D geometry live whenever design sliders change
  useEffect(() => {
    if (shelterGroupRef.current) {
      buildShelterMeshes(shelterGroupRef.current, design);
    }
  }, [design]);

  const handleZoom = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextLen = Math.max(4.5, Math.min(16.5, offset.length() * factor));
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  };

  const resetView = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.set(7.4, 5.0, 8.2);
    controls.target.set(0, 1.35, 0);
    controls.update();
  };

  return (
    <div
      className={`relative flex flex-col items-center justify-center rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm ${className}`}
    >
      {/* Header Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[var(--line)] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">Illustrative 3D home (not to scale)</Badge>
          <span className="text-[11px] text-[var(--ink-2)] hidden sm:inline">
            Drag to rotate · Pinch or scroll to zoom
          </span>
        </div>

        {/* Camera & Zoom Controls */}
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

      {/* Responsive 3D WebGL Container */}
      <div className="relative w-full h-[270px] sm:h-[320px] md:h-[340px] rounded-[8px] bg-gradient-to-b from-[var(--surface-2)]/50 to-[var(--surface-2)]/90 border border-[var(--line)] overflow-hidden">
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

        {/* Floating Compass Indicator */}
        <div className="absolute top-3 left-3 flex items-center space-x-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--surface)]/90 backdrop-blur-sm border border-[var(--line)] text-xs tabular-nums text-[var(--ink)] shadow-sm pointer-events-none">
          <div
            className="w-4 h-4 flex items-center justify-center transition-transform duration-100"
            style={{ transform: `rotate(${design.orientation}deg)` }}
          >
            <Compass className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <span className="font-medium">{design.orientation}° Facing</span>
        </div>
      </div>

      {/* Parameter Readouts */}
      {showLabels && (
        <div className="w-full mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Roof insulation</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.roof_insulation_thickness} mm
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Walls</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.wall_insulation_thickness} mm · <span className="capitalize">{design.wall_mass_class}</span>
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Windows & Shade</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.wwr}% · {design.shading_depth.toFixed(2)} m
            </span>
          </div>
          <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
            <span className="text-[var(--ink-2)] block text-[11px]">Roof Finish</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {design.roof_solar_absorptance <= 0.4 ? "Cool reflective" : "Standard / dark"} ({design.roof_solar_absorptance.toFixed(2)})
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default Shelter3DViewer;
