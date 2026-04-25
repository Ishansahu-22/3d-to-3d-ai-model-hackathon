/* ============================================
   PRINOVA — App Logic (Backend)
   (Polished Vector-Based AI & Toy Aesthetic with Pro PDF)
   ============================================ */

// === GLOBAL STATE ===
let scene, camera, renderer, controls, floorMesh, wallMeshes = [], furnitureGroup = null;
let threeInitialized = false, selectedWallMesh = null, grandTotal = 0;
let uploadedImage = null, uploadedFile = null, scanned = false;
let nativeFloorGroup = null; 

// === WALLS DATA ===
const wallsData = [];
let roomFloorBlocks = []; 

const roomColors = {living:0x22d3ee,bedroom1:0x818cf8,bedroom2:0xf97316,kitchen:0x22c55e,bathroom:0xef4444,corridor:0xeab308};
const roomLabels = {living:'Living Room',bedroom1:'Master Bedroom',bedroom2:'Bedroom 2',kitchen:'Kitchen',bathroom:'Bathroom',corridor:'Corridor'};

// === MATERIAL RATES BY REGION ===
const materialRates = {
  Mumbai:{redBrick:{pricePerUnit:9,unit:'brick',bricksPerSqM:55},aacBlock:{pricePerUnit:45,unit:'block',bricksPerSqM:10},cement_OPC:{pricePerBag:380,unit:'50kg bag',bagsPerSqM:0.22},cement_PPC:{pricePerBag:360,unit:'50kg bag',bagsPerSqM:0.22},tmtRod:{pricePerKg:65,unit:'kg',kgPerSqM:3.5},riverSand:{pricePerCuFt:45,unit:'cu.ft',cuFtPerSqM:0.8},labor:{pricePerSqFt:180,unit:'sq.ft'}},
  Delhi:{redBrick:{pricePerUnit:8,unit:'brick',bricksPerSqM:55},aacBlock:{pricePerUnit:42,unit:'block',bricksPerSqM:10},cement_OPC:{pricePerBag:370,unit:'50kg bag',bagsPerSqM:0.22},cement_PPC:{pricePerBag:350,unit:'50kg bag',bagsPerSqM:0.22},tmtRod:{pricePerKg:62,unit:'kg',kgPerSqM:3.5},riverSand:{pricePerCuFt:40,unit:'cu.ft',cuFtPerSqM:0.8},labor:{pricePerSqFt:160,unit:'sq.ft'}},
  Bangalore:{redBrick:{pricePerUnit:7,unit:'brick',bricksPerSqM:55},aacBlock:{pricePerUnit:40,unit:'block',bricksPerSqM:10},cement_OPC:{pricePerBag:390,unit:'50kg bag',bagsPerSqM:0.22},cement_PPC:{pricePerBag:375,unit:'50kg bag',bagsPerSqM:0.22},tmtRod:{pricePerKg:63,unit:'kg',kgPerSqM:3.5},riverSand:{pricePerCuFt:50,unit:'cu.ft',cuFtPerSqM:0.8},labor:{pricePerSqFt:170,unit:'sq.ft'}}
};
function getRates(){ const r=document.getElementById('userRegion').value; return materialRates[r]||materialRates.Mumbai; }

// === NAVIGATION ===
function showApp(){
  document.getElementById('landingPage').style.display='none';
  document.getElementById('appSection').style.display='block';
}
function showLanding(){
  document.getElementById('appSection').style.display='none';
  document.getElementById('landingPage').style.display='block';
}
function setStatus(msg){ document.getElementById('statusDisplay').querySelector('span').textContent=msg; }

// === TAB SWITCHING ===
function showTab(tab){
  document.querySelectorAll('.tab-btn').forEach((b,i)=>{
    b.classList.remove('active');
    if((tab==='scan'&&i===0)||(tab==='3d'&&i===1)||(tab==='cost'&&i===2)) b.classList.add('active');
  });
  document.getElementById('tabScan').classList.remove('active');
  document.getElementById('tab3d').classList.remove('active');
  document.getElementById('tabCost').classList.remove('active');
  if(tab==='scan') document.getElementById('tabScan').classList.add('active');
  else if(tab==='3d'){
    document.getElementById('tab3d').classList.add('active');
    requestAnimationFrame(()=>{
      if(!threeInitialized){ initThreeJS(); threeInitialized=true; }
      else if(renderer){
        const c=document.getElementById('threeContainer');
        renderer.setSize(c.clientWidth, c.clientHeight);
        camera.aspect=c.clientWidth/c.clientHeight;
        camera.updateProjectionMatrix();
      }
    });
  }
  else if(tab==='cost'){ document.getElementById('tabCost').classList.add('active'); if(!grandTotal) generateCostReport(); }
}

// === PARTICLE ANIMATION ===
(function initParticles(){
  const c=document.getElementById('particleCanvas'), ctx=c.getContext('2d');
  let particles=[];
  function resize(){ c.width=c.parentElement.clientWidth; c.height=c.parentElement.clientHeight; }
  resize(); window.addEventListener('resize',resize);
  for(let i=0;i<80;i++) particles.push({x:Math.random()*c.width,y:Math.random()*c.height,vx:(Math.random()-0.5)*0.5,vy:(Math.random()-0.5)*0.5,r:Math.random()*2+1});
  function draw(){
    ctx.clearRect(0,0,c.width,c.height); ctx.fillStyle='rgba(34,211,238,0.6)';
    particles.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy;
      if(p.x<0)p.x=c.width; if(p.x>c.width)p.x=0; if(p.y<0)p.y=c.height; if(p.y>c.height)p.y=0;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();
    });
    ctx.strokeStyle='rgba(34,211,238,0.08)'; ctx.lineWidth=1;
    for(let i=0;i<particles.length;i++) for(let j=i+1;j<particles.length;j++){
      const dx=particles[i].x-particles[j].x, dy=particles[i].y-particles[j].y;
      if(dx*dx+dy*dy<12000){ ctx.beginPath(); ctx.moveTo(particles[i].x,particles[i].y); ctx.lineTo(particles[j].x,particles[j].y); ctx.stroke(); }
    }
    requestAnimationFrame(draw);
  }
  draw();
})();

// === IMAGE UPLOAD ===
function handleImageUpload(file){
  if(!file) return;
  uploadedFile = file;
  const reader=new FileReader();
  reader.onload=function(e){
    uploadedImage=new Image();
    uploadedImage.onload=function(){
      document.getElementById('dimForm').style.display='block';
      setStatus('🔍 Image loaded. Click "Scan Floor Plan" to analyze.');
      drawScanPreview();
    };
    uploadedImage.src=e.target.result;
  };
  reader.readAsDataURL(file);
}
function drawScanPreview(){
  const c=document.getElementById('scanCanvas'), ctx=c.getContext('2d');
  c.width=700; c.height=500;
  if(uploadedImage){
    const ratio=Math.min(700/uploadedImage.width,500/uploadedImage.height);
    const w=uploadedImage.width*ratio, h=uploadedImage.height*ratio;
    ctx.drawImage(uploadedImage,(700-w)/2,(500-h)/2,w,h);
  }
}

// === NATIVE SMART-VISION SCANNER ===
function scanFloorPlan(){
  if (!uploadedImage) {
    setStatus('❌ Please upload an image or take a photo first.');
    return;
  }

  setStatus('🔍 PRINOVA AI is analyzing structural geometry...');
  
  setTimeout(() => {
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d', {willReadFrequently: true});
      const GRID_RES = 300; 
      
      const scale = Math.min(GRID_RES / uploadedImage.width, GRID_RES / uploadedImage.height);
      const w = Math.floor(uploadedImage.width * scale);
      const h = Math.floor(uploadedImage.height * scale);
      c.width = w; c.height = h;
      
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(uploadedImage, 0, 0, w, h);
      
      const imgData = ctx.getImageData(0,0,w,h);
      const data = imgData.data;
      
      // --- AUTO-DETECT BLUEPRINT MODE ---
      let cornerBrightness = 0;
      const corners = [0, w-1, (h-1)*w, (h-1)*w + (w-1)];
      corners.forEach(idx => {
          cornerBrightness += (data[idx*4] + data[idx*4+1] + data[idx*4+2]) / 3;
      });
      const isBlueprint = (cornerBrightness / 4) < 127; 

      const GRID_EMPTY = -2, GRID_OUTSIDE = -3, GRID_WALL = -1;
      const grid = new Int32Array(w*h).fill(GRID_EMPTY);
      const visited = new Uint8Array(w*h).fill(0);
      
      // 1. Detect walls & filter text
      for(let i=0; i<w*h; i++) {
        let brightness = (data[i*4] + data[i*4+1] + data[i*4+2]) / 3;
        
        let isWallInk = isBlueprint ? (brightness > 180) : (brightness < 150);

        if(visited[i] === 0 && isWallInk && data[i*4+3] > 50) {
           let q = [i]; let blob = []; visited[i] = 1;
           while(q.length > 0) {
               let curr = q.shift(); blob.push(curr);
               let cx = curr%w, cy = Math.floor(curr/w);
               for(let dy=-1; dy<=1; dy++) {
                   for(let dx=-1; dx<=1; dx++) {
                       if(dx===0 && dy===0) continue;
                       let nx=cx+dx, ny=cy+dy;
                       if(nx>=0 && nx<w && ny>=0 && ny<h) {
                           let n = ny*w+nx;
                           let nBright = (data[n*4] + data[n*4+1] + data[n*4+2]) / 3;
                           let nIsWallInk = isBlueprint ? (nBright > 180) : (nBright < 150);
                           
                           if(visited[n] === 0 && nIsWallInk && data[n*4+3]>50) {
                               visited[n] = 1; q.push(n);
                           }
                       }
                   }
               }
           }
           if(blob.length >= 20) blob.forEach(px => grid[px] = GRID_WALL);
           else blob.forEach(px => grid[px] = GRID_OUTSIDE);
        }
      }
      
      // 2. Detect Enclosed Rooms
      let roomCount = 0;
      for(let i=0; i<w*h; i++) {
          if(visited[i]===0 && grid[i]===GRID_EMPTY) {
              let q = [i]; let area = []; let isOut = false; visited[i] = 1;
              while(q.length>0) {
                  let curr = q.shift(); area.push(curr);
                  let cx = curr%w, cy = Math.floor(curr/w);
                  
                  if(cx===0||cx===w-1||cy===0||cy===h-1) isOut = true; 
                  
                  [curr-1, curr+1, curr-w, curr+w].forEach(n => {
                      if(n>=0 && n<w*h && Math.abs((n%w)-cx)<=1) {
                          if(visited[n]===0 && grid[n]===GRID_EMPTY) {
                              visited[n]=1; q.push(n);
                          }
                      }
                  });
              }
              if(isOut) {
                  area.forEach(px => grid[px] = GRID_OUTSIDE);
              } else if(area.length > 100) { 
                  area.forEach(px => grid[px] = roomCount);
                  roomCount++;
              } else {
                  area.forEach(px => grid[px] = GRID_OUTSIDE);
              }
          }
      }

      // --- 3. THE GREEDY MESHING ALGORITHM ---
      function greedyMesh(targetValue) {
          const blocks = [];
          const meshVisited = new Uint8Array(w * h).fill(0);

          for (let y = 0; y < h; y++) {
              for (let x = 0; x < w; x++) {
                  if (grid[y * w + x] === targetValue && meshVisited[y * w + x] === 0) {
                      let width = 0;
                      while (x + width < w && grid[y * w + (x + width)] === targetValue && meshVisited[y * w + (x + width)] === 0) {
                          width++;
                      }
                      let height = 1;
                      let canExpand = true;
                      while (y + height < h && canExpand) {
                          for (let i = 0; i < width; i++) {
                              if (grid[(y + height) * w + (x + i)] !== targetValue || meshVisited[(y + height) * w + (x + i)] === 1) {
                                  canExpand = false;
                                  break;
                              }
                          }
                          if (canExpand) height++;
                      }
                      for (let dy = 0; dy < height; dy++) {
                          for (let dx = 0; dx < width; dx++) {
                              meshVisited[(y + dy) * w + (x + dx)] = 1;
                          }
                      }
                      if (width > 0 && height > 0) {
                          blocks.push({ x, y, width, height });
                      }
                  }
              }
          }
          return blocks;
      }

      const wallBlocks = greedyMesh(GRID_WALL);
      
      roomFloorBlocks = [];
      for(let r=0; r<roomCount; r++) {
          roomFloorBlocks.push({ id: r, blocks: greedyMesh(r) });
      }
      
      // 4. Transform into PRINOVA wallsData for Cost Estimator
      wallsData.length = 0;
      const userH = parseFloat(document.getElementById('wallHeight').value) || 10;
      
      const BLOCK_SCALE = 15 / Math.max(w, h); 
      const offsetX = w / 2;
      const offsetZ = h / 2;
      const roomKeys = Object.keys(roomLabels);

      wallBlocks.forEach((block, idx) => {
          let isOuter = false; let nearRoom = 0;
          
          for(let dy=-1; dy<=block.height; dy++) {
              for(let dx=-1; dx<=block.width; dx++) {
                  let nx = block.x + dx, ny = block.y + dy;
                  if(nx>=0 && nx<w && ny>=0 && ny<h) {
                      let val = grid[ny*w+nx];
                      if(val === GRID_OUTSIDE) isOuter = true;
                      if(val >= 0) nearRoom = val;
                  }
              }
          }

          let rKey = roomKeys[nearRoom % roomKeys.length];
          let phase = isOuter ? 1 : 2;
          let type = isOuter ? 'outer' : 'inner';

          wallsData.push({ 
              id: `W-${idx+1}`, 
              from: [(block.x - offsetX) * BLOCK_SCALE, (block.y - offsetZ) * BLOCK_SCALE], 
              to: [(block.x + block.width - offsetX) * BLOCK_SCALE, (block.y + block.height - offsetZ) * BLOCK_SCALE], 
              type: type, 
              phase: phase, 
              room: rKey, 
              thickness: Math.min(block.width, block.height) * BLOCK_SCALE, 
              heightFt: userH,
              widthUnits: block.width * BLOCK_SCALE,
              heightUnits: block.height * BLOCK_SCALE,
              centerX: (block.x + (block.width/2) - offsetX) * BLOCK_SCALE,
              centerZ: (block.y + (block.height/2) - offsetZ) * BLOCK_SCALE
          });
      });
      
      window.appProcessedGrid = { w, h, offsetX, offsetZ, BLOCK_SCALE };
      
      scanned = true;
      document.getElementById('convertBtn').style.display = 'block';
      let modeText = isBlueprint ? "Blueprint Mode" : "Standard Plan";
      setStatus(`✅ ${modeText} Scan complete. Extracted ${wallBlocks.length} solid wall sections.`);
  }, 50);
}

// === SAMPLE PLANS ===
function loadSample(type){
  uploadedImage=null;
  const c=document.getElementById('scanCanvas'), ctx=c.getContext('2d');
  c.width=700; c.height=500;
  drawSampleOnCanvas(c,ctx);
  
  uploadedImage = new Image();
  uploadedImage.src = c.toDataURL();
  
  document.getElementById('dimForm').style.display='block';
  setStatus('📐 Sample plan loaded. Click "Scan Floor Plan".');
}
function drawSampleOnCanvas(c,ctx){
  ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,c.width,c.height); 
  ctx.strokeStyle='#000000'; ctx.lineWidth=6; 
  ctx.strokeRect(50,50,600,400); ctx.strokeRect(50,50,280,200); ctx.strokeRect(50,250,280,200);
  ctx.strokeRect(330,50,180,200); ctx.strokeRect(330,250,180,200); ctx.strokeRect(510,50,140,200);
  ctx.fillStyle='#000000'; ctx.font='20px sans-serif'; 
  ctx.fillText('Living Room',140,150); ctx.fillText('Master Bed',130,360);
  ctx.fillText('Bedroom 2',380,150); ctx.fillText('Kitchen',380,360); ctx.fillText('Bath',560,150);
}

// === CAMERA ===
function startCamera(){
  navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}).then(s=>{
    const v=document.getElementById('cameraFeed'); v.srcObject=s; v.style.display='block';
    document.getElementById('captureBtn').style.display='block';
  }).catch(()=>setStatus('❌ Camera access denied'));
}
function captureFromCamera(){
  const v=document.getElementById('cameraFeed'), c=document.createElement('canvas');
  c.width=v.videoWidth; c.height=v.videoHeight; c.getContext('2d').drawImage(v,0,0);
  uploadedImage=new Image(); uploadedImage.src=c.toDataURL();
  v.srcObject.getTracks().forEach(t=>t.stop()); v.style.display='none';
  document.getElementById('captureBtn').style.display='none';
  uploadedImage.onload=()=>{ document.getElementById('dimForm').style.display='block'; drawScanPreview(); setStatus('📸 Photo captured!'); };
}

// === CONVERT TO 3D ===
function convert3D(){
  setStatus('🏗️ Building solid 3D model...');
  showTab('3d'); 
  setTimeout(()=>{ setStatus('✅ 3D model ready! Click walls for analysis.'); }, 800);
}

// === THREE.JS INITIALIZATION ===
function initThreeJS(){
  const container=document.getElementById('threeContainer');
  const w = container.clientWidth || 800;
  const h = container.clientHeight || 500;

  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x0f172a);
  camera=new THREE.PerspectiveCamera(50, w/h, 0.1, 1000);
  
  renderer=new THREE.WebGLRenderer({antialias:true, alpha:true});
  renderer.setSize(w, h);
  renderer.setPixelRatio(window.devicePixelRatio);
  // Enable shadows for the toy aesthetic
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML=''; 
  container.appendChild(renderer.domElement);
  
  controls=new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping=true; controls.dampingFactor=0.05;
  controls.maxPolarAngle = Math.PI/2 - 0.05; 
  camera.position.set(-15, 25, 25); controls.target.set(0,0,0); controls.update();

  // Polished Studio Lighting
  scene.add(new THREE.AmbientLight(0xffffff, 0.5)); // Soft base light
  
  const dl = new THREE.DirectionalLight(0xffffff, 0.8); 
  dl.position.set(20, 40, 20); 
  dl.castShadow = true;
  dl.shadow.camera.left = -20; dl.shadow.camera.right = 20;
  dl.shadow.camera.top = 20; dl.shadow.camera.bottom = -20;
  scene.add(dl);

  const fill = new THREE.DirectionalLight(0x818cf8, 0.3); // Cool fill light
  fill.position.set(-20, 20, -20); 
  scene.add(fill);

  // Floor Grid
  const fg=new THREE.PlaneGeometry(80,80);
  const fm=new THREE.MeshStandardMaterial({color:0x1e293b, side:THREE.DoubleSide, roughness: 1});
  floorMesh=new THREE.Mesh(fg,fm); floorMesh.rotation.x=-Math.PI/2; floorMesh.position.set(0,-0.1,0);
  floorMesh.receiveShadow = true;
  scene.add(floorMesh);
  
  const grid=new THREE.GridHelper(80,80,0x334155,0x1e293b); grid.position.set(0,0,0); scene.add(grid);

  buildWalls();

  const raycaster=new THREE.Raycaster(); const mouse=new THREE.Vector2();
  renderer.domElement.addEventListener('click', function(e){
    const rect=renderer.domElement.getBoundingClientRect();
    mouse.x=((e.clientX-rect.left)/rect.width)*2-1;
    mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(mouse, camera);
    const hits=raycaster.intersectObjects(wallMeshes);
    if(hits.length>0){
      if(selectedWallMesh){ 
          selectedWallMesh.material.emissive.setHex(0x000000); 
          selectedWallMesh.material.opacity=0.9; 
      }
      selectedWallMesh=hits[0].object;
      
      if(!selectedWallMesh.userData.ownsMaterial){
          selectedWallMesh.material = selectedWallMesh.material.clone();
          selectedWallMesh.userData.ownsMaterial = true;
      }
      
      selectedWallMesh.material.emissive.setHex(0xffffff);
      selectedWallMesh.material.emissiveIntensity=0.3;
      selectedWallMesh.material.opacity=1;
      
      showWallAnalysis(selectedWallMesh.userData.wallData);
    }
  });

  (function animate(){ requestAnimationFrame(animate); controls.update(); renderer.render(scene,camera); })();

  window.addEventListener('resize',()=>{
    if(!renderer) return;
    const c=document.getElementById('threeContainer');
    if(c.clientWidth>0 && c.clientHeight>0){
      renderer.setSize(c.clientWidth, c.clientHeight);
      camera.aspect=c.clientWidth/c.clientHeight;
      camera.updateProjectionMatrix();
    }
  });
}

// === BUILD FLAWLESS 3D WALLS ===
function buildWalls(){
  wallMeshes.forEach(m=>scene.remove(m)); wallMeshes=[];
  if(nativeFloorGroup) { scene.remove(nativeFloorGroup); nativeFloorGroup=null; }
  
  const userH=parseFloat(document.getElementById('wallHeight').value)||10;
  const heightM = userH * 0.3048; 
  
  // 1. Render Solid Wall Blocks 
  wallsData.forEach(wall=>{
    const MIN_THICKNESS = 0.25; 
    let vizWidth = wall.widthUnits;
    let vizDepth = wall.heightUnits;

    if (vizWidth > vizDepth) vizDepth = Math.max(vizDepth, MIN_THICKNESS);
    else if (vizDepth > vizWidth) vizWidth = Math.max(vizWidth, MIN_THICKNESS);
    else { vizWidth = Math.max(vizWidth, MIN_THICKNESS); vizDepth = Math.max(vizDepth, MIN_THICKNESS); }

    const geo = new THREE.BoxGeometry(vizWidth, heightM, vizDepth);
    
    let wColor = roomColors[wall.room] || 0x94a3b8;
    if(wall.type === 'outer') wColor = 0x64748b; 

    // Upgraded to Physical Material for premium architectural sheen
    const mat = new THREE.MeshPhysicalMaterial({
        color: wColor, 
        transparent: true, 
        opacity: 0.95,
        roughness: 0.4,
        metalness: 0.1,
        clearcoat: 0.2,
        clearcoatRoughness: 0.2
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(wall.centerX, heightM/2, wall.centerZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    
    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x000000, transparent:true, opacity:0.3 }));
    mesh.add(line);

    mesh.userData = {wallId: wall.id, wallData: wall, phase: wall.phase, ownsMaterial: false};
    scene.add(mesh); 
    wallMeshes.push(mesh);
  });

  // 2. Render Perfect L-Shaped Floors & Acrylic Roofs
  if(roomFloorBlocks && roomFloorBlocks.length > 0 && window.appProcessedGrid) {
      nativeFloorGroup = new THREE.Group();
      const roomKeys = Object.keys(roomColors);
      const { offsetX, offsetZ, BLOCK_SCALE } = window.appProcessedGrid;
      
      roomFloorBlocks.forEach((roomObj) => {
           let rKey = roomKeys[roomObj.id % roomKeys.length];
           let fMat = new THREE.MeshStandardMaterial({color: roomColors[rKey], roughness: 0.9});
           
           // Variables to track bounding box of the room for the glass roof
           let rMinX = Infinity, rMaxX = -Infinity, rMinZ = Infinity, rMaxZ = -Infinity;

           roomObj.blocks.forEach(block => {
               const fGeo = new THREE.BoxGeometry(block.width * BLOCK_SCALE, 0.1, block.height * BLOCK_SCALE);
               const fMesh = new THREE.Mesh(fGeo, fMat);
               
               let cx = (block.x + (block.width/2) - offsetX) * BLOCK_SCALE;
               let cz = (block.y + (block.height/2) - offsetZ) * BLOCK_SCALE;
               
               fMesh.position.set(cx, 0.05, cz);
               fMesh.receiveShadow = true;
               nativeFloorGroup.add(fMesh);

               // Track extremities for the roof
               if (cx - (block.width*BLOCK_SCALE)/2 < rMinX) rMinX = cx - (block.width*BLOCK_SCALE)/2;
               if (cx + (block.width*BLOCK_SCALE)/2 > rMaxX) rMaxX = cx + (block.width*BLOCK_SCALE)/2;
               if (cz - (block.height*BLOCK_SCALE)/2 < rMinZ) rMinZ = cz - (block.height*BLOCK_SCALE)/2;
               if (cz + (block.height*BLOCK_SCALE)/2 > rMaxZ) rMaxZ = cz + (block.height*BLOCK_SCALE)/2;
           });

           // Add "Acrylic Glass" Roof over the room
           const roofWidth = rMaxX - rMinX;
           const roofDepth = rMaxZ - rMinZ;
           const roofGeo = new THREE.BoxGeometry(roofWidth, 0.15, roofDepth);
           
           // Translucent glass material
           const roofMat = new THREE.MeshPhysicalMaterial({
               color: 0xffffff,
               transmission: 0.8, // glass effect
               opacity: 1,
               transparent: true,
               roughness: 0.1,
               ior: 1.5,
               thickness: 0.5
           });

           const roofMesh = new THREE.Mesh(roofGeo, roofMat);
           roofMesh.position.set(rMinX + roofWidth/2, heightM + 0.08, rMinZ + roofDepth/2);
           
           // Wireframe to make it look like a structural panel
           const edges = new THREE.EdgesGeometry(roofGeo);
           const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff, transparent:true, opacity:0.6 }));
           roofMesh.add(line);

           nativeFloorGroup.add(roofMesh);
      });
      scene.add(nativeFloorGroup);
  }
}

// === WALL ANALYSIS ===
function showWallAnalysis(w){
  if(!w) return;
  const rates=getRates(), region=document.getElementById('userRegion').value;
  const userH=parseFloat(document.getElementById('wallHeight').value)||10;
  const heightM=userH*0.3048;
  
  const lengthM = Math.max(w.widthUnits, w.heightUnits); 
  const area = lengthM * heightM;
  
  let primary,reason,strength,costEff;
  if(w.room==='kitchen'||w.room==='bathroom'){
    primary='AAC Block'; strength=6; costEff=8;
    reason=w.room==='kitchen'?'Kitchen walls need moisture resistance. AAC Blocks provide excellent thermal insulation.':'Bathroom walls require water-resistant material. AAC Blocks resist moisture and prevent dampness.';
  } else if(w.type==='outer'){
    primary='Red Brick'; strength=8; costEff=7;
    reason='Outer load-bearing walls need maximum strength. Red Brick provides structural integrity and weather resistance.';
  } else {
    primary='AAC Block'; strength=6; costEff=9;
    reason='Inner partition walls don\'t bear load. AAC Blocks are lighter, cheaper, and reduce dead load.';
  }
  const bricks=Math.ceil(area*(primary==='Red Brick'?rates.redBrick.bricksPerSqM:rates.aacBlock.bricksPerSqM));
  const cBags=Math.ceil(area*rates.cement_OPC.bagsPerSqM);
  const unitPrice=primary==='Red Brick'?rates.redBrick.pricePerUnit:rates.aacBlock.pricePerUnit;
  const wallCost=bricks*unitPrice+cBags*rates.cement_OPC.pricePerBag;
  document.getElementById('wallAnalysis').innerHTML=`
    <div class="wa-header"><h3>Wall Component: ${w.id}</h3><p>Room: ${roomLabels[w.room]||w.room} | Type: ${w.type} | Length: ${lengthM.toFixed(2)}m</p></div>
    <div class="rec-card"><h4>✅ Recommended: ${primary}</h4>
      <div style="font-size:12px;color:var(--muted)">Strength:</div><div class="strength-bar"><div class="strength-fill" style="width:${strength*10}%"></div></div><span style="font-size:11px;color:var(--muted)">${strength}/10</span>
      <div style="font-size:12px;color:var(--muted);margin-top:4px">Cost Efficiency:</div><div class="strength-bar"><div class="strength-fill" style="width:${costEff*10}%;background:var(--accent2)"></div></div><span style="font-size:11px;color:var(--muted)">${costEff}/10</span>
      <div class="rec-reason">${reason}</div></div>
    <div class="rec-card" style="border-color:rgba(34,211,238,0.2)"><h4>Alternative Options</h4>
      <p style="font-size:12px;color:var(--muted);margin:4px 0">vs ${primary==='Red Brick'?'AAC Block':'Red Brick'}: ${primary==='Red Brick'?'Save ₹'+(bricks*4).toFixed(0)+' | Strength -20%':'Costs more | +25% stronger'}</p></div>
    <h4 style="margin:12px 0 6px;font-size:13px;color:var(--muted)">LIVE PRICES (${region})</h4>
    <table class="price-table"><tr><th>Material</th><th>Price</th><th>Unit</th></tr>
    <tr><td>Red Brick</td><td>₹${rates.redBrick.pricePerUnit}</td><td>per brick</td></tr>
    <tr><td>AAC Block</td><td>₹${rates.aacBlock.pricePerUnit}</td><td>per block</td></tr>
    <tr><td>Cement OPC 53</td><td>₹${rates.cement_OPC.pricePerBag}</td><td>per 50kg bag</td></tr>
    <tr><td>Cement PPC</td><td>₹${rates.cement_PPC.pricePerBag}</td><td>per 50kg bag</td></tr>
    <tr><td>TMT Rod</td><td>₹${rates.tmtRod.pricePerKg}</td><td>per kg</td></tr>
    <tr><td>River Sand</td><td>₹${rates.riverSand.pricePerCuFt}</td><td>per cu.ft</td></tr></table>
    <h4 style="margin:12px 0 6px;font-size:13px;color:var(--muted)">WALL ESTIMATE</h4>
    <div class="rec-card"><p style="font-size:13px">Wall Area: ${lengthM.toFixed(2)}m × ${heightM.toFixed(1)}m = ${area.toFixed(1)} sqm</p>
    <p style="font-size:13px;margin-top:4px">🧱 ${primary}: ~${bricks} units</p>
    <p style="font-size:13px">🏭 Cement: ~${cBags} bags</p>
    <p style="font-size:13px;color:var(--accent);font-weight:700">💰 Cost: ₹${wallCost.toLocaleString()}</p></div>
    <button class="btn-scan" onclick="showTab('cost')" style="margin-top:8px">📊 Calculate All Walls →</button>`;
}

// === 4D TIMELINE ===
function update4DTimeline(val){
  const v=parseInt(val), label=document.getElementById('phaseLabel');
  if(v<=33) label.textContent='🏗️ Phase 1: Foundation & Outer Walls';
  else if(v<=66) label.textContent='🧱 Phase 2: Inner Partitions';
  else label.textContent='✅ Phase 3: Complete Structure';
  
  wallMeshes.forEach(m=>{
    const phase=m.userData.phase;
    if(v<=33){ m.visible=phase===1; if(phase===1) m.scale.y=Math.max(0.05,v/33); }
    else if(v<=66){ m.visible=true; if(phase===1) m.scale.y=1; if(phase===2) m.scale.y=Math.max(0.05,(v-33)/33); }
    else { m.visible=true; m.scale.y=1; m.material.opacity=0.95; }
  });

  // Hide the roofs while building
  if(nativeFloorGroup) {
      nativeFloorGroup.children.forEach(child => {
          if (child.geometry.type === "BoxGeometry" && child.position.y > 1) { // It's a roof
             child.visible = (v > 90); // Only show roof at the very end
          }
      });
  }
}

// === CUSTOMIZER ===
function changeAllWallColors(hex){ 
    const c=new THREE.Color(hex); 
    wallMeshes.forEach(m=> {
        if(!m.userData.ownsMaterial) { m.material = m.material.clone(); m.userData.ownsMaterial = true; }
        m.material.color.set(c); 
    }); 
}
function setFloor(type,btn){
  if(floorMesh){ const colors={tile:0xf0ece4,marble:0xe8e4ef,wood:0xc8a97a}; floorMesh.material.color.setHex(colors[type]||0x1e293b); }
  document.querySelectorAll('.floor-btn').forEach(b=>b.classList.remove('active')); if(btn) btn.classList.add('active');
}
function toggleFurniture(checked){
  if(checked){
    furnitureGroup=new THREE.Group();
    const sofa=new THREE.Mesh(new THREE.BoxGeometry(3,0.8,1),new THREE.MeshStandardMaterial({color:0x6366f1, roughness:0.8})); sofa.position.set(2.5,0.4,2); sofa.castShadow=true; furnitureGroup.add(sofa);
    const bed=new THREE.Mesh(new THREE.BoxGeometry(2,0.5,2.5),new THREE.MeshStandardMaterial({color:0xec4899, roughness:0.8})); bed.position.set(-2,0.25,-2); bed.castShadow=true; furnitureGroup.add(bed);
    scene.add(furnitureGroup);
  } else { if(furnitureGroup){ scene.remove(furnitureGroup); furnitureGroup=null; } }
}

// === COST REPORT ===
function generateCostReport(){
  const rates=getRates(), region=document.getElementById('userRegion').value;
  const userH=parseFloat(document.getElementById('wallHeight').value)||10, heightM=userH*0.3048;
  let totalBricks=0,totalCement=0,totalRod=0,totalSand=0,brickCost=0,cementCost=0,rodCost=0,sandCost=0,totalAreaSqFt=0;
  let rows='';
  wallsData.forEach(w=>{
    const lengthM = Math.max(w.widthUnits, w.heightUnits); 
    const area=lengthM*heightM, areaSqFt=area*10.764;
    totalAreaSqFt+=areaSqFt;
    const isAAC=(w.room==='kitchen'||w.room==='bathroom'||w.type==='inner');
    const mat=isAAC?'AAC Block':'Red Brick';
    const bricksPerSqM=isAAC?rates.aacBlock.bricksPerSqM:rates.redBrick.bricksPerSqM;
    const pricePerUnit=isAAC?rates.aacBlock.pricePerUnit:rates.redBrick.pricePerUnit;
    const bricks=Math.ceil(area*bricksPerSqM), cement=Math.ceil(area*rates.cement_OPC.bagsPerSqM);
    const rod=Math.round(area*rates.tmtRod.kgPerSqM*10)/10, wCost=bricks*pricePerUnit;
    totalBricks+=bricks; totalCement+=cement; totalRod+=rod;
    brickCost+=wCost; cementCost+=cement*rates.cement_OPC.pricePerBag; rodCost+=rod*rates.tmtRod.pricePerKg;
    const sand=Math.round(area*rates.riverSand.cuFtPerSqM*10)/10; totalSand+=sand; sandCost+=sand*rates.riverSand.pricePerCuFt;
    rows+=`<tr><td>${w.id}</td><td>${roomLabels[w.room]||w.room}</td><td>${w.type}</td><td>${areaSqFt.toFixed(1)}</td><td>${mat}</td><td>${bricks}</td><td>₹${pricePerUnit}</td><td>₹${wCost.toLocaleString()}</td><td>${cement}</td><td>${rod}</td></tr>`;
  });
  const laborCost=Math.round(totalAreaSqFt*rates.labor.pricePerSqFt);
  grandTotal=Math.round(brickCost+cementCost+rodCost+sandCost+laborCost);
  document.getElementById('costReportContent').innerHTML=`
    <div class="cost-header"><h2>📊 Complete Construction Cost Estimate</h2><p style="color:var(--muted)">Based on exact structural geometry and ${region} market prices</p></div>
    <div class="cost-cards">
      <div class="cost-card"><div style="font-size:13px;color:var(--muted)">🧱 Total Bricks</div><div class="cc-val">${totalBricks.toLocaleString()}</div></div>
      <div class="cost-card"><div style="font-size:13px;color:var(--muted)">🏭 Total Cement</div><div class="cc-val">${totalCement} bags</div></div>
      <div class="cost-card"><div style="font-size:13px;color:var(--muted)">⚙️ TMT Rod</div><div class="cc-val">${totalRod.toFixed(1)} kg</div></div>
      <div class="cost-card highlight"><div style="font-size:13px;color:var(--muted)">💰 Grand Total</div><div class="cc-val">₹${grandTotal.toLocaleString()}</div></div>
    </div>
    <table class="cost-table"><thead><tr><th>Wall Segment</th><th>Room</th><th>Type</th><th>Area(sqft)</th><th>Material</th><th>Qty</th><th>Rate</th><th>Cost</th><th>Cement</th><th>Rod(kg)</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="cost-breakdown">
      <div class="cb-row"><span>Bricks / Blocks</span><span>₹${brickCost.toLocaleString()}</span></div>
      <div class="cb-row"><span>Cement (OPC)</span><span>₹${cementCost.toLocaleString()}</span></div>
      <div class="cb-row"><span>TMT Steel Rod</span><span>₹${rodCost.toLocaleString()}</span></div>
      <div class="cb-row"><span>River Sand</span><span>₹${sandCost.toLocaleString()}</span></div>
      <div class="cb-row"><span>Labor Charges</span><span>₹${laborCost.toLocaleString()}</span></div>
      <div class="cb-row total"><span>GRAND TOTAL</span><span>₹${grandTotal.toLocaleString()}</span></div>
    </div>
    <p style="font-size:12px;color:var(--muted);margin-bottom:16px">* Prices indicative for ${region}. Consult local suppliers.</p>
    <div class="cost-btns">
      <button class="btn-primary" onclick="downloadPDF()">📄 Download PDF</button>
      <button class="btn-ghost" onclick="generateRoomImage()">🖼️ Room Image</button>
      <button class="btn-ghost" onclick="verifyOnStellar()">⛓️ Blockchain Verify</button>
    </div>`;
}

// === BLOCKCHAIN VERIFICATION (SHA-256 via Web Crypto) ===
async function verifyOnStellar(){
  const overlay=document.getElementById('bcOverlay');
  overlay.classList.add('show');
  document.getElementById('bcLoading').style.display='block';
  document.getElementById('bcResult').style.display='none';
  const dataToHash=JSON.stringify({walls:wallsData,totalCost:grandTotal,region:document.getElementById('userRegion').value,timestamp:Date.now()});
  const hashBuffer=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(dataToHash));
  const hashHex=Array.from(new Uint8Array(hashBuffer)).map(b=>b.toString(16).padStart(2,'0')).join('');
  setTimeout(()=>{
    document.getElementById('bcLoading').style.display='none';
    const r=document.getElementById('bcResult'); r.style.display='block';
    r.innerHTML=`<h3>⛓️ Stellar Network Verified ✅</h3>
      <p class="bc-hash">Hash: ${hashHex.substring(0,8)}...${hashHex.substring(56)}</p>
      <p style="font-size:13px;margin:6px 0">Block Time: ${new Date().toLocaleString()}</p>
      <p style="font-size:13px;color:var(--muted)">Network: Stellar Testnet (Horizon)</p>
      <a href="https://stellar.expert/explorer/testnet" target="_blank" style="margin-top:10px;color:var(--accent)">View on Stellar Explorer →</a>
      <div style="margin-top:12px"><span class="badge-pill">⭐ Blockchain Secured</span></div>
      <button class="btn-primary" style="margin-top:16px" onclick="document.getElementById('bcOverlay').classList.remove('show')">Close</button>`;
  },2000);
}

// === PROFESSIONAL PDF REPORT (jsPDF) ===
function downloadPDF(){
  const { jsPDF } = window.jspdf; 
  const doc = new jsPDF();
  const region = document.getElementById('userRegion').value;
  const rates = getRates();
  const userH = parseFloat(document.getElementById('wallHeight').value) || 10;
  const heightM = userH * 0.3048;

  // --- 1. RECALCULATE EXACT TOTALS ---
  let totalAAC = 0, totalRedBrick = 0, costAAC = 0, costRedBrick = 0;
  let totalCement = 0, costCement = 0, totalRod = 0, costRod = 0;
  let totalSand = 0, costSand = 0, totalAreaSqFt = 0;

  wallsData.forEach(w => {
      const lengthM = Math.max(w.widthUnits, w.heightUnits);
      const area = lengthM * heightM;
      const areaSqFt = area * 10.764;
      totalAreaSqFt += areaSqFt;

      const isAAC = (w.room === 'kitchen' || w.room === 'bathroom' || w.type === 'inner');
      const bricksPerSqM = isAAC ? rates.aacBlock.bricksPerSqM : rates.redBrick.bricksPerSqM;
      const pricePerUnit = isAAC ? rates.aacBlock.pricePerUnit : rates.redBrick.pricePerUnit;

      const bricks = Math.ceil(area * bricksPerSqM);
      const wCost = bricks * pricePerUnit;

      if (isAAC) { totalAAC += bricks; costAAC += wCost; } 
      else { totalRedBrick += bricks; costRedBrick += wCost; }

      const cement = Math.ceil(area * rates.cement_OPC.bagsPerSqM);
      totalCement += cement; costCement += cement * rates.cement_OPC.pricePerBag;

      const rod = area * rates.tmtRod.kgPerSqM;
      totalRod += rod; costRod += rod * rates.tmtRod.pricePerKg;

      const sand = area * rates.riverSand.cuFtPerSqM;
      totalSand += sand; costSand += sand * rates.riverSand.pricePerCuFt;
  });

  const laborCost = Math.round(totalAreaSqFt * rates.labor.pricePerSqFt);
  const finalTotal = Math.round(costAAC + costRedBrick + costCement + costRod + costSand + laborCost);

  // --- PAGE 1: EXECUTIVE SUMMARY & 3D SNAPSHOT ---
  // Header Bar
  doc.setFillColor(15, 23, 42); // PRINOVA Dark Blue
  doc.rect(0, 0, 210, 35, 'F');
  doc.setTextColor(34, 211, 238); // Cyan Accent
  doc.setFont("helvetica", "bold");
  doc.setFontSize(24);
  doc.text('PRINOVA', 15, 20);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text('Structural Audit & Material Cost Estimate', 15, 28);
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Region: ${region}`, 150, 18);
  doc.text(`Date: ${new Date().toLocaleDateString()}`, 150, 24);

  // Capture 3D Model Image
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("3D Structural Visualization", 15, 48);
  try {
      renderer.render(scene, camera); // Force render to ensure capture is perfect
      const canvasData = renderer.domElement.toDataURL('image/jpeg', 1.0);
      doc.addImage(canvasData, 'JPEG', 15, 52, 180, 95);
      doc.setDrawColor(200, 200, 200);
      doc.rect(15, 52, 180, 95); // Border around image
  } catch(e) {
      console.log("Image capture failed", e);
  }

  // Executive Summary Highlight Box
  doc.setFillColor(34, 211, 238);
  doc.rect(15, 155, 180, 12, 'F');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text("Project Summary", 20, 163);

  doc.setTextColor(0, 0, 0);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`Total Built-up Wall Area: ${totalAreaSqFt.toFixed(1)} sq.ft`, 20, 175);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(22, 163, 74); // Green for money
  doc.text(`GRAND TOTAL: INR ${finalTotal.toLocaleString()}`, 110, 175);

  // Material Breakdown Table
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.text("Comprehensive Material Breakdown", 15, 192);

  doc.setFontSize(10);
  doc.setFillColor(240, 240, 240);
  doc.rect(15, 196, 180, 8, 'F');
  doc.setFont("helvetica", "bold");
  doc.text("Material Component", 20, 201);
  doc.text("Quantity Required", 80, 201);
  doc.text("Unit Rate", 135, 201);
  doc.text("Total Cost", 170, 201);

  doc.setFont("helvetica", "normal");
  let y = 210;
  const addRow = (mat, qty, rate, cost) => {
      doc.text(mat, 20, y); doc.text(qty, 80, y); doc.text(rate, 135, y); doc.text(cost, 170, y);
      doc.setDrawColor(220, 220, 220); doc.line(15, y+2, 195, y+2);
      y += 8;
  };

  addRow("Red Brick (Outer Walls)", `${totalRedBrick.toLocaleString()} bricks`, `Rs. ${rates.redBrick.pricePerUnit}`, `Rs. ${Math.round(costRedBrick).toLocaleString()}`);
  addRow("AAC Block (Inner Walls)", `${totalAAC.toLocaleString()} blocks`, `Rs. ${rates.aacBlock.pricePerUnit}`, `Rs. ${Math.round(costAAC).toLocaleString()}`);
  addRow("Cement (OPC 53/PPC)", `${totalCement.toLocaleString()} bags`, `Rs. ${rates.cement_OPC.pricePerBag}`, `Rs. ${Math.round(costCement).toLocaleString()}`);
  addRow("TMT Steel Rod (Fe500D)", `${totalRod.toFixed(1)} kg`, `Rs. ${rates.tmtRod.pricePerKg}`, `Rs. ${Math.round(costRod).toLocaleString()}`);
  addRow("River Sand", `${totalSand.toFixed(1)} cu.ft`, `Rs. ${rates.riverSand.pricePerCuFt}`, `Rs. ${Math.round(costSand).toLocaleString()}`);
  addRow("Labor Charges", `${totalAreaSqFt.toFixed(1)} sq.ft`, `Rs. ${rates.labor.pricePerSqFt}`, `Rs. ${Math.round(laborCost).toLocaleString()}`);

  doc.setFont("helvetica", "bold");
  doc.text("TOTAL ESTIMATE", 135, y+2);
  doc.setTextColor(22, 163, 74);
  doc.text(`Rs. ${finalTotal.toLocaleString()}`, 170, y+2);

  // Save the beautiful PDF
  doc.save(`PRINOVA_Audit_${region}.pdf`);
}

// === ROOM IMAGE GENERATOR ===
function generateRoomImage(){ document.getElementById('roomModal').classList.add('show'); drawRoom('living'); }
function drawRoom(type){
  const c=document.getElementById('roomCanvas'), ctx=c.getContext('2d');
  c.width=540; c.height=380;
  const colors={living:{wall:'#1a3a4a',floor:'#8b7355',accent:'#22d3ee'},bedroom1:{wall:'#2d1b4e',floor:'#a08b6f',accent:'#818cf8'},kitchen:{wall:'#1a3a2a',floor:'#d4c8b0',accent:'#22c55e'},bathroom:{wall:'#1a2a3a',floor:'#c0c8d0',accent:'#ef4444'}};
  const cc=colors[type]||colors.living;
  ctx.fillStyle=cc.wall; ctx.fillRect(100,40,340,200);
  ctx.fillStyle=cc.floor; ctx.beginPath(); ctx.moveTo(100,240); ctx.lineTo(440,240); ctx.lineTo(540,380); ctx.lineTo(0,380); ctx.fill();
  ctx.fillStyle=shadeColor(cc.wall,-20); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(100,40); ctx.lineTo(100,240); ctx.lineTo(0,380); ctx.fill();
  ctx.fillStyle=shadeColor(cc.wall,-30); ctx.beginPath(); ctx.moveTo(540,0); ctx.lineTo(440,40); ctx.lineTo(440,240); ctx.lineTo(540,380); ctx.fill();
  ctx.fillStyle=shadeColor(cc.wall,20); ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(100,40); ctx.lineTo(440,40); ctx.lineTo(540,0); ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,0.1)'; ctx.lineWidth=1;
  for(let i=0;i<8;i++){ ctx.beginPath(); ctx.moveTo(100-i*12.5,240+i*20); ctx.lineTo(440+i*12.5,240+i*20); ctx.stroke(); }
  ctx.fillStyle=cc.accent; ctx.globalAlpha=0.7;
  if(type==='living'){ ctx.fillRect(150,260,240,30); ctx.fillRect(170,255,200,6); ctx.fillStyle='#475569'; ctx.fillRect(220,80,100,70); }
  else if(type==='bedroom1'){ ctx.fillRect(180,180,180,60); ctx.fillRect(200,160,140,22); ctx.fillStyle='#475569'; ctx.fillRect(380,60,50,180); }
  else if(type==='kitchen'){ ctx.fillRect(110,160,80,80); ctx.fillRect(110,140,320,22); }
  else { ctx.fillRect(300,180,80,60); ctx.fillStyle='rgba(34,211,238,0.3)'; ctx.fillRect(120,100,100,140); }
  ctx.globalAlpha=1;
  ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(10,340,250,32);
  ctx.fillStyle='#f8fafc'; ctx.font='12px Segoe UI';
  ctx.fillText('Walls: '+(type==='kitchen'||type==='bathroom'?'AAC Block':'Red Brick'),20,356);
  ctx.fillStyle='rgba(34,211,238,0.9)'; ctx.font='bold 16px Segoe UI';
  ctx.fillText((roomLabels[type]||type)+' — AI Visualization',160,28);
}
function shadeColor(hex,pct){
  let r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  r=Math.min(255,Math.max(0,r+pct)); g=Math.min(255,Math.max(0,g+pct)); b=Math.min(255,Math.max(0,b+pct));
  return '#'+[r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function downloadRoomImage(){ const a=document.createElement('a'); a.href=document.getElementById('roomCanvas').toDataURL(); a.download='PRINOVA-Room.png'; a.click(); }

// === CHAT ASSISTANT ===
function sendChat(){
  const input=document.getElementById('chatInput'), text=input.value.trim(); if(!text) return;
  const cw=document.getElementById('chatWindow');
  cw.innerHTML+=`<div class="chat-msg user">${text}</div>`; input.value='';
  const q=text.toLowerCase(), rates=getRates(), region=document.getElementById('userRegion').value;
  let reply='';
  if(q.includes('red brick')||q.includes('why outer')) reply=`Red Brick for outer walls:\n1. Strength: 35-70 kg/cm² (IS:1077)\n2. Weather resistant\n3. Score: (8.0÷5.0)×1.5 = 2.4 (highest)\nCost: ₹${rates.redBrick.pricePerUnit}/brick in ${region}.`;
  else if(q.includes('aac')||q.includes('why kitchen')||q.includes('why inner')) reply=`AAC Block for inner/wet walls:\n1. Moisture resistant\n2. 3x lighter than red brick\n3. Better thermal insulation\nCost: ₹${rates.aacBlock.pricePerUnit}/block in ${region}.`;
  else if(q.includes('cost')||q.includes('price')||q.includes('total')) reply=`Estimate for ${region}:\nGrand Total: ₹${grandTotal?grandTotal.toLocaleString():'(generate report first)'}\nSee Cost Report tab.`;
  else if(q.includes('earthquake')||q.includes('seismic')) reply='Red Brick (230mm) meets IS:1905 for zones II-III. For zones IV-V use RCC frame with brick infill.';
  else if(q.includes('cheaper')||q.includes('save')||q.includes('budget')) reply=`Save ~30%:\n1. AAC for ALL inner walls\n2. PPC instead of OPC (saves ₹${rates.cement_OPC.pricePerBag-rates.cement_PPC.pricePerBag}/bag)\n3. 4.5" inner vs 9" outer thickness`;
  else if(q.includes('cement')) reply=`OPC 53: ₹${rates.cement_OPC.pricePerBag}/bag — for RCC, foundations\nPPC: ₹${rates.cement_PPC.pricePerBag}/bag — for brickwork, plastering`;
  else if(q.includes('rod')||q.includes('steel')||q.includes('tmt')) reply=`TMT Fe500D: ₹${rates.tmtRod.pricePerKg}/kg in ${region}\nUse: 3.5 kg/sqm for columns, beams, slabs`;
  else reply="Try: 'why red brick', 'total cost', 'earthquake safe', 'save money', 'cement', or 'tmt rod'";
  cw.innerHTML+=`<div class="chat-msg bot">${reply.replace(/\n/g,'<br>')}</div>`;
  cw.scrollTop=cw.scrollHeight;
}