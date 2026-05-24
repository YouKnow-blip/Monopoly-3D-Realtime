import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PlayerState, PropertyOwnership, MONOPOLY_TILES, TOKEN_SKINS } from '../types';

interface ThreeBoardProps {
  players: PlayerState[];
  boardState: { [tileIndex: string]: PropertyOwnership };
  currentTurnIndex: number;
}

export function getTileCoords(index: number): { x: number; z: number } {
  // Center is at 0, 0. Corner tiles are at coords +- 5 on X and Z
  if (index >= 0 && index <= 10) {
    return { x: 5 - index, z: 5 };
  } else if (index > 10 && index <= 20) {
    return { x: -5, z: 5 - (index - 10) };
  } else if (index > 20 && index <= 30) {
    return { x: -5 + (index - 20), z: -5 };
  } else {
    return { x: 5, z: -5 + (index - 30) };
  }
}

// Colors for property groups of Monopoly
const GROUP_COLORS: { [group: string]: number } = {
  brown: 0x78350f,     // #78350f
  lightblue: 0x60a5fa, // #60a5fa
  pink: 0xec4899,      // #ec4899
  orange: 0xf97316,    // #f97316
  red: 0xef4444,       // #ef4444
  yellow: 0xeab308,    // #eab308
  green: 0x22c55e,     // #22c55e
  darkblue: 0x1d4ed8,  // #1d4ed8
  railroad: 0x475569,  // #475569
  utility: 0x06b6d4    // #06b6d4
};

export default function ThreeBoard({ players, boardState, currentTurnIndex }: ThreeBoardProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [cameraAutoRotate, setCameraAutoRotate] = useState(false);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // --- SCENE SETUP ---
    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight || 450;
    
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f172a); // dark background slate

    // --- CAMERA ---
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 10, 10);

    // --- RENDERER ---
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mountRef.current.appendChild(renderer.domElement);

    // --- ORBIT CONTROLS ---
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.1; // Don't go below ground level
    controls.minDistance = 3;
    controls.maxDistance = 25;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // --- LIGHTS ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.bias = -0.001;
    scene.add(dirLight);

    // Minor blue secondary light
    const pointLight = new THREE.PointLight(0x3b82f6, 0.5, 30);
    pointLight.position.set(-10, 5, -10);
    scene.add(pointLight);

    // --- MONOPOLY BOARD BACKPLANE ---
    const boardGroup = new THREE.Group();
    scene.add(boardGroup);

    // Base square
    const baseGeo = new THREE.BoxGeometry(11, 0.4, 11);
    const baseMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 10 });
    const boardBase = new THREE.Mesh(baseGeo, baseMat);
    boardBase.position.y = -0.2;
    boardBase.receiveShadow = true;
    boardGroup.add(boardBase);

    // Inner green play area
    const innerGeo = new THREE.PlaneGeometry(9, 9);
    const innerMat = new THREE.MeshPhongMaterial({
      color: 0x0f172a,
      side: THREE.DoubleSide
    });
    const innerBoard = new THREE.Mesh(innerGeo, innerMat);
    innerBoard.rotation.x = -Math.PI / 2;
    innerBoard.position.y = 0.01;
    boardGroup.add(innerBoard);

    // Subtle decor text "МОНОПОЛИЯ" inside the middle
    // To keep robust without dynamic font loader, render a 3D gold star or gem in center
    const centerGemGeo = new THREE.OctahedronGeometry(0.6, 0);
    const centerGemMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b, // beautiful golden gem
      roughness: 0.1,
      metalness: 0.8,
      emissive: 0xd97706,
      emissiveIntensity: 0.2
    });
    const centerGem = new THREE.Mesh(centerGemGeo, centerGemMat);
    centerGem.position.set(0, 0.4, 0);
    centerGem.castShadow = true;
    boardGroup.add(centerGem);

    // --- TILE CONSTRUCTIONS ---
    const tileMeshes: THREE.Object3D[] = [];
    
    MONOPOLY_TILES.forEach((tile) => {
      const coords = getTileCoords(tile.index);
      const isCorner = tile.index % 10 === 0;

      // Base plate for tile
      const tileWidth = isCorner ? 1.0 : 0.8;
      const tileDepth = isCorner ? 1.0 : 1.0;
      const tileHeight = 0.05;

      const tileGeo = new THREE.BoxGeometry(tileWidth, tileHeight, tileDepth);
      const tileMat = new THREE.MeshPhongMaterial({
        color: isCorner ? 0x334155 : 0x1e293b,
        shininess: 20,
        specular: 0x475569
      });
      const tileMesh = new THREE.Mesh(tileGeo, tileMat);
      tileMesh.position.set(coords.x, tileHeight / 2, coords.z);
      tileMesh.receiveShadow = true;
      boardGroup.add(tileMesh);
      tileMeshes.push(tileMesh);

      // Group colored strip for buyable properties
      if (GROUP_COLORS[tile.group] !== undefined && tile.category === 'property') {
        const stripW = isCorner ? 0.9 : 0.72;
        const stripH = 0.02;
        const stripD = 0.2;
        const stripGeo = new THREE.BoxGeometry(stripW, stripH, stripD);
        const stripMat = new THREE.MeshPhongMaterial({ color: GROUP_COLORS[tile.group], shininess: 50 });
        const strip = new THREE.Mesh(stripGeo, stripMat);
        
        // Position color strip towards board inside
        // If bottom row: push Z positive
        // If left row: rotate or offset X negative
        let offsetZ = 0.35;
        let offsetX = 0;
        let rotY = 0;

        if (tile.index > 10 && tile.index < 20) {
          // Left row: rotate and strip is on inner edge
          rotY = Math.PI / 2;
          offsetX = 0.35;
          offsetZ = 0;
        } else if (tile.index > 20 && tile.index < 30) {
          // Top row
          offsetZ = -0.35;
        } else if (tile.index > 30) {
          // Right row
          rotY = Math.PI / 2;
          offsetX = -0.35;
          offsetZ = 0;
        } else {
          // Bottom row
          offsetZ = 0.35;
        }

        strip.rotation.y = rotY;
        strip.position.set(coords.x + offsetX, tileHeight + stripH, coords.z + offsetZ);
        boardGroup.add(strip);
      }
    });

    // --- OWNERSHIP FLUGS AND BUILDINGS ---
    const updateDynamicElements = () => {
      // Remove old dynamic meshes (houses, hotels, owner rings)
      const toRemove: THREE.Object3D[] = [];
      boardGroup.children.forEach((child) => {
        if (child.name && (child.name.startsWith('house_') || child.name.startsWith('hotel_') || child.name.startsWith('owner_'))) {
          toRemove.push(child);
        }
      });
      toRemove.forEach((mesh) => boardGroup.remove(mesh));

      // Draw active houses/hotels/owner outlines
      Object.entries(boardState).forEach(([indexStr, ownership]) => {
        const index = parseInt(indexStr);
        if (isNaN(index)) return;
        const tile = MONOPOLY_TILES[index];
        if (!tile || !ownership.ownerUid) return;

        const coords = getTileCoords(index);

        // Find owner player color for rendering ownership peg
        const ownerPlayer = players.find(p => p.uid === ownership.ownerUid);
        const playerIndex = players.findIndex(p => p.uid === ownership.ownerUid);
        const colorHex = ownerPlayer 
          ? TOKEN_SKINS.find(s => s.id === ownerPlayer.token)?.color || '#fbbf24'
          : '#ffffff';
        const ownerColor = new THREE.Color(colorHex);

        // Owner peg/ring around outer tile edge
        const pegGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8);
        const pegMat = new THREE.MeshPhongMaterial({ color: ownerColor, shininess: 50 });
        const peg = new THREE.Mesh(pegGeo, pegMat);
        
        let pegOffsetZ = -0.35;
        let pegOffsetX = 0;
        if (index > 10 && index < 20) {
          pegOffsetX = -0.35;
          pegOffsetZ = 0;
        } else if (index > 20 && index < 30) {
          pegOffsetZ = 0.35;
        } else if (index > 30) {
          pegOffsetX = 0.35;
          pegOffsetZ = 0;
        } else {
          pegOffsetZ = -0.35;
        }
        peg.name = `owner_${index}`;
        peg.position.set(coords.x + pegOffsetX, 0.08, coords.z + pegOffsetZ);
        peg.castShadow = true;
        boardGroup.add(peg);

        // Draw Houses
        const houseUnits = ownership.houses;
        if (houseUnits > 0 && houseUnits <= 4) {
          const houseGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
          const houseMat = new THREE.MeshPhongMaterial({ color: 0x10b981, shininess: 20 }); // Emerald green

          for (let h = 0; h < houseUnits; h++) {
            const houseMesh = new THREE.Mesh(houseGeo, houseMat);
            houseMesh.name = `house_${index}_${h}`;
            
            // Offset houses along the tile
            const step = 0.15;
            const startOffset = -((houseUnits - 1) * step) / 2;
            const houseOffset = startOffset + h * step;

            let hX = 0;
            let hZ = 0;
            if ((index > 10 && index < 20) || index > 30) {
              // Verticals (sides) -> arrange along Z axis
              hZ = houseOffset;
            } else {
              // Horizontals (top, bottom) -> arrange along X axis
              hX = houseOffset;
            }

            // Keep them relative to tile color banner offset
            let stripOffsetZ = 0.25;
            let stripOffsetX = 0;
            if (index > 10 && index < 20) { stripOffsetX = 0.25; stripOffsetZ = 0; }
            else if (index > 20 && index < 30) stripOffsetZ = -0.25;
            else if (index > 30) { stripOffsetX = -0.25; stripOffsetZ = 0; }

            houseMesh.position.set(coords.x + hX + stripOffsetX, 0.11, coords.z + hZ + stripOffsetZ);
            houseMesh.castShadow = true;
            boardGroup.add(houseMesh);
          }
        } else if (houseUnits === 5) {
          // It's a Hotel!
          const hotelGeo = new THREE.BoxGeometry(0.24, 0.2, 0.18);
          const hotelMat = new THREE.MeshPhongMaterial({ color: 0xef4444, shininess: 40 }); // Bright Red
          const hotelMesh = new THREE.Mesh(hotelGeo, hotelMat);
          hotelMesh.name = `hotel_${index}`;

          // Keep them relative to tile color banner offset
          let stripOffsetZ = 0.25;
          let stripOffsetX = 0;
          if (index > 10 && index < 20) { stripOffsetX = 0.25; stripOffsetZ = 0; }
          else if (index > 20 && index < 30) stripOffsetZ = -0.25;
          else if (index > 30) { stripOffsetX = -0.25; stripOffsetZ = 0; }

          hotelMesh.position.set(coords.x + stripOffsetX, 0.15, coords.z + stripOffsetZ);
          hotelMesh.castShadow = true;
          boardGroup.add(hotelMesh);
        }
      });
    };

    updateDynamicElements();

    // --- PROCEDURAL PLAYER TOKENS RENDERING ---
    const playersGroup = new THREE.Group();
    scene.add(playersGroup);

    interface LoadedToken {
      uid: string;
      mesh: THREE.Group;
      currentIndex: number;
      targetCoords: { x: number; z: number };
      visualPos: { x: number; z: number; y: number };
    }

    const loadedTokens: LoadedToken[] = [];

    // Create 3D items for active players
    players.forEach((player, i) => {
      const tileCoords = getTileCoords(player.position);
      const playerSkin = TOKEN_SKINS.find(s => s.id === player.token) || TOKEN_SKINS[0];
      const tokenColor = new THREE.Color(playerSkin.color);

      const tokenContainer = new THREE.Group();

      // Draw custom procedural tokens based on skins
      if (player.token === 'car') {
        // Red Sleek Wedge Race Car
        const carBodyGeo = new THREE.BoxGeometry(0.25, 0.1, 0.4);
        const carMat = new THREE.MeshStandardMaterial({ color: tokenColor, metalness: 0.8, roughness: 0.2 });
        const carBody = new THREE.Mesh(carBodyGeo, carMat);
        carBody.position.y = 0.08;
        carBody.castShadow = true;
        tokenContainer.add(carBody);

        const spoilerGeo = new THREE.BoxGeometry(0.28, 0.08, 0.05);
        const spoiler = new THREE.Mesh(spoilerGeo, carMat);
        spoiler.position.set(0, 0.15, -0.16);
        tokenContainer.add(spoiler);

        const wheelGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.04, 8);
        const wheelMat = new THREE.MeshPhongMaterial({ color: 0x111111 });
        [-0.14, 0.14].forEach((xVal) => {
          [-0.12, 0.12].forEach((zVal) => {
            const wheel = new THREE.Mesh(wheelGeo, wheelMat);
            wheel.rotation.z = Math.PI / 2;
            wheel.position.set(xVal, 0.05, zVal);
            tokenContainer.add(wheel);
          });
        });
      } else if (player.token === 'hat') {
        // Gentleman top hat
        const brimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.02, 16);
        const hatMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }); // Black felt
        const ribbonMat = new THREE.MeshPhongMaterial({ color: 0xd97706 }); // Golden silk ribbon
        
        const brim = new THREE.Mesh(brimGeo, hatMat);
        brim.position.y = 0.01;
        brim.castShadow = true;
        tokenContainer.add(brim);

        const crownGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.25, 16);
        const crown = new THREE.Mesh(crownGeo, hatMat);
        crown.position.y = 0.13;
        crown.castShadow = true;
        tokenContainer.add(crown);

        const ribbonGeo = new THREE.CylinderGeometry(0.121, 0.121, 0.04, 16);
        const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
        ribbon.position.y = 0.04;
        tokenContainer.add(ribbon);
      } else if (player.token === 'dog') {
        // Cyber dog
        const bodyGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.25, 8);
        const dogMat = new THREE.MeshStandardMaterial({ color: tokenColor, roughness: 0.3, metalness: 0.5 });
        const body = new THREE.Mesh(bodyGeo, dogMat);
        body.rotation.x = Math.PI / 2;
        body.position.y = 0.16;
        body.castShadow = true;
        tokenContainer.add(body);

        const headGeo = new THREE.SphereGeometry(0.08, 8, 8);
        const head = new THREE.Mesh(headGeo, dogMat);
        head.position.set(0, 0.28, 0.1);
        tokenContainer.add(head);

        const snoutGeo = new THREE.BoxGeometry(0.06, 0.06, 0.08);
        const snout = new THREE.Mesh(snoutGeo, dogMat);
        snout.position.set(0, 0.27, 0.16);
        tokenContainer.add(snout);

        // Legs
        const legGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.14, 8);
        [-0.06, 0.06].forEach((xLeg) => {
          [-0.08, 0.08].forEach((zLeg) => {
            const leg = new THREE.Mesh(legGeo, dogMat);
            leg.position.set(xLeg, 0.07, zLeg);
            tokenContainer.add(leg);
          });
        });
      } else if (player.token === 'boat') {
        // Luxury White/Mint Yacht
        const hullGeo = new THREE.BoxGeometry(0.18, 0.12, 0.45);
        const hullMat = new THREE.MeshStandardMaterial({ color: tokenColor, metalness: 0.1, roughness: 0.1 });
        const hull = new THREE.Mesh(hullGeo, hullMat);
        hull.position.y = 0.06;
        hull.castShadow = true;
        tokenContainer.add(hull);

        const deckGeo = new THREE.BoxGeometry(0.14, 0.1, 0.25);
        const deckMat = new THREE.MeshPhongMaterial({ color: 0xffffff });
        const cabin = new THREE.Mesh(deckGeo, deckMat);
        cabin.position.set(0, 0.14, -0.05);
        tokenContainer.add(cabin);

        const windshieldGeo = new THREE.BoxGeometry(0.12, 0.06, 0.05);
        const windMat = new THREE.MeshPhongMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.6 });
        const windowMesh = new THREE.Mesh(windshieldGeo, windMat);
        windowMesh.position.set(0, 0.16, 0.08);
        tokenContainer.add(windowMesh);
      } else {
        // 'dino' Rex shape
        const dinoMat = new THREE.MeshStandardMaterial({ color: tokenColor, roughness: 0.4, metalness: 0.6 });
        const dinoBodyGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.26, 8);
        const body = new THREE.Mesh(dinoBodyGeo, dinoMat);
        body.position.y = 0.19;
        body.rotation.x = -Math.PI / 8;
        body.castShadow = true;
        tokenContainer.add(body);

        const dinoHeadGeo = new THREE.BoxGeometry(0.09, 0.09, 0.16);
        const head = new THREE.Mesh(dinoHeadGeo, dinoMat);
        head.position.set(0, 0.35, 0.08);
        tokenContainer.add(head);

        const feetGeo = new THREE.BoxGeometry(0.16, 0.04, 0.16);
        const feet = new THREE.Mesh(feetGeo, dinoMat);
        feet.position.set(0, 0.02, 0.02);
        tokenContainer.add(feet);

        const tailGeo = new THREE.ConeGeometry(0.06, 0.25, 8);
        const tail = new THREE.Mesh(tailGeo, dinoMat);
        tail.position.set(0, 0.14, -0.16);
        tail.rotation.x = -Math.PI / 3;
        tokenContainer.add(tail);
      }

      // Add miniature light highlight under the active turn token
      if (i === currentTurnIndex) {
        const ringGeo = new THREE.RingGeometry(0.35, 0.38, 16);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xfff000, side: THREE.DoubleSide });
        const glowRing = new THREE.Mesh(ringGeo, ringMat);
        glowRing.rotation.x = -Math.PI / 2;
        glowRing.position.y = 0.03;
        tokenContainer.add(glowRing);
      }

      tokenContainer.position.set(tileCoords.x, 0.05, tileCoords.z);
      playersGroup.add(tokenContainer);

      loadedTokens.push({
        uid: player.uid,
        mesh: tokenContainer,
        currentIndex: player.position,
        targetCoords: { x: tileCoords.x, z: tileCoords.z },
        visualPos: { x: tileCoords.x, z: tileCoords.z, y: 0.05 }
      });
    });

    // --- ANIMATION FRAME ---
    let frameId: number;

    const animate = () => {
      frameId = requestAnimationFrame(animate);

      // 1. Interpolate players coordinates for ultra smooth sliding
      // Sort players by token position to offset tokens sharing the exact same tile and avoid overlaps
      const positionCounts: { [pos: number]: number } = {};

      players.forEach((player) => {
        const count = positionCounts[player.position] || 0;
        positionCounts[player.position] = count + 1;

        const token = loadedTokens.find((t) => t.uid === player.uid);
        if (token) {
          const rawCoords = getTileCoords(player.position);
          
          // Apply a neat ring layout displacement if multiple tokens share a square
          let dx = 0;
          let dz = 0;
          if (count > 0) {
            const angle = (count * Math.PI) / 2.5; // Stagger offsets
            const radius = 0.22;
            dx = Math.cos(angle) * radius;
            dz = Math.sin(angle) * radius;
          }

          token.targetCoords = { x: rawCoords.x + dx, z: rawCoords.z + dz };
          
          // Interpolate/Lerp coordinates
          const lerpSpeed = 0.08;
          token.visualPos.x += (token.targetCoords.x - token.visualPos.x) * lerpSpeed;
          token.visualPos.z += (token.targetCoords.z - token.visualPos.z) * lerpSpeed;

          // Cute tiny hop/bounce when sliding!
          const distance = Math.hypot(token.targetCoords.x - token.visualPos.x, token.targetCoords.z - token.visualPos.z);
          token.visualPos.y = 0.05 + Math.sin(Math.min(distance, 1) * Math.PI) * 0.4;

          token.mesh.position.set(token.visualPos.x, token.visualPos.y, token.visualPos.z);
          
          // Face direction of forward motion
          if (distance > 0.05) {
            const angle = Math.atan2(token.targetCoords.x - token.visualPos.x, token.targetCoords.z - token.visualPos.z);
            token.mesh.rotation.y = angle;
          } else {
            // Idle rotate active player turning ring slightly
            token.mesh.rotation.y += 0.005;
          }
        }
      });

      // 2. Center gem spin
      centerGem.rotation.y += 0.01;
      centerGem.rotation.x += 0.005;

      // 3. Auto rotation of camera if toggle is active
      if (cameraAutoRotate) {
        boardGroup.rotation.y += 0.001;
        playersGroup.rotation.y += 0.001;
      } else {
        boardGroup.rotation.y = 0;
        playersGroup.rotation.y = 0;
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // --- RESIZE HANDLER ---
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight || 450;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // --- CLEANUP ---
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
      controls.dispose();
    };
  }, [players, boardState, currentTurnIndex, cameraAutoRotate]);

  return (
    <div id="three-container-wrapper" className="relative w-full h-[380px] md:h-[480px] rounded-2xl overflow-hidden shadow-2xl bg-slate-900 border border-slate-800">
      <div id="three-3d-board-viewport" className="w-full h-full" ref={mountRef} />
      
      {/* 3D controls overlay helper */}
      <div id="three-controls-overlay" className="absolute bottom-4 left-4 flex gap-2 z-10">
        <button
          id="btn-rotate-3d-camera"
          onClick={() => setCameraAutoRotate(!cameraAutoRotate)}
          className={`px-3 py-1.5 rounded-lg text-xs font-mono select-none transition-all duration-300 ${
            cameraAutoRotate
              ? 'bg-emerald-500 hover:bg-emerald-600 text-slate-950 shadow-md shadow-emerald-500/20'
              : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300'
          }`}
        >
          {cameraAutoRotate ? '● ВРАЩЕНИЕ' : '○ ВРАЩЕНИЕ'}
        </button>
        <span className="hidden sm:inline bg-slate-950/70 border border-slate-800 text-slate-400 text-[10px] font-mono px-3 py-1.5 rounded-lg">
          ⚙️ Зажмите ЛКМ для поворота / Колесо для зума
        </span>
      </div>
    </div>
  );
}
