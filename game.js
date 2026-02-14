import * as THREE from 'three';

let gameStarted = false;
let audioCtx, engineOsc, engineLFO, engineGain, driftGain;

// 1. OVOZ TIZIMI (BMW M5 Real G'irrillash)
function initAudio() {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Motor g'irrillashi
    engineOsc = audioCtx.createOscillator();
    engineGain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(120, audioCtx.currentTime); 
    filter.Q.setValueAtTime(10, audioCtx.currentTime);

    engineOsc.type = 'sawtooth'; 
    engineOsc.frequency.setValueAtTime(40, audioCtx.currentTime); 
    
    engineLFO = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    engineLFO.frequency.setValueAtTime(12, audioCtx.currentTime);
    lfoGain.gain.setValueAtTime(15, audioCtx.currentTime);
    engineLFO.connect(lfoGain);
    lfoGain.connect(engineOsc.frequency);
    engineLFO.start();

    engineOsc.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(audioCtx.destination);
    engineGain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    engineOsc.start();

    // Drift chiyillashi
    driftGain = audioCtx.createGain();
    const driftFilter = audioCtx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.setValueAtTime(800, audioCtx.currentTime);
    driftFilter.Q.setValueAtTime(15, audioCtx.currentTime);

    const noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for(let i=0; i<data.length; i++) data[i] = Math.random() * 2 - 1;
    
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuf; noise.loop = true;
    noise.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(audioCtx.destination);
    driftGain.gain.setValueAtTime(0, audioCtx.currentTime);
    noise.start();
}

window.startGame = () => {
    document.getElementById('start-screen').style.display = 'none';
    if(!audioCtx) initAudio(); else audioCtx.resume();
    gameStarted = true;
};

// --- SCENE & WORLD SETTINGS ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 2000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const skyGroup = new THREE.Group(); scene.add(skyGroup);
const sun = new THREE.Mesh(new THREE.SphereGeometry(15, 32), new THREE.MeshBasicMaterial({ color: 0xffdd00 }));
sun.position.set(0, 400, 0); skyGroup.add(sun);
const moon = new THREE.Mesh(new THREE.SphereGeometry(12, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
moon.position.set(0, -400, 0); skyGroup.add(moon);

const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
mainLight.castShadow = true; mainLight.shadow.mapSize.set(2048, 2048);
scene.add(mainLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

// DUNYO TILELARI
const worldElements = [], smokeParticles = [], windows = [];
const tileSize = 300;
const groundTiles = [];
const groundMat = new THREE.MeshStandardMaterial({ color: 0x1b2e11, roughness: 0.9 });

for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(tileSize, tileSize), groundMat);
        tile.rotation.x = -Math.PI / 2; tile.position.set(x * tileSize, 0, z * tileSize);
        tile.receiveShadow = true; scene.add(tile); groundTiles.push(tile);
    }
}

// O'YIN OBYEKTLARI
function createHouse(x, z) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(12, 16, 12), new THREE.MeshStandardMaterial({ color: 0x444444 }));
    body.position.y = 8; body.castShadow = true; g.add(body);
    const winGeo = new THREE.PlaneGeometry(2, 2.5);
    for(let i=0; i<4; i++) {
        const w = new THREE.Mesh(winGeo, new THREE.MeshStandardMaterial({ color: 0x111, emissive: 0x000 }));
        if(i==0) w.position.set(0, 10, 6.01);
        if(i==1) { w.position.set(0, 10, -6.01); w.rotation.y = Math.PI; }
        if(i==2) { w.position.set(6.01, 10, 0); w.rotation.y = Math.PI/2; }
        if(i==3) { w.position.set(-6.01, 10, 0); w.rotation.y = -Math.PI/2; }
        g.add(w); windows.push(w);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10, 8, 4), new THREE.MeshStandardMaterial({ color: 0x222 }));
    roof.position.y = 20; roof.rotation.y = Math.PI/4; g.add(roof);
    g.position.set(x, 0, z); g.userData = { type: 'house' };
    scene.add(g); worldElements.push(g);
}

function createTree(x, z) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0x3d2b1f }));
    trunk.position.y = 2; g.add(trunk);
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(3, 8, 8), new THREE.MeshStandardMaterial({ color: 0x1e8449 }));
    leaves.position.y = 6; leaves.castShadow = true; g.add(leaves);
    g.position.set(x, 0, z); g.userData = { type: 'tree' };
    scene.add(g); worldElements.push(g);
}

function createRamp(x, z) {
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(15, 4, 25), new THREE.MeshStandardMaterial({ color: 0xff4400 }));
    ramp.rotation.x = -0.3; ramp.position.set(x, 1, z);
    ramp.receiveShadow = true; ramp.userData = { type: 'ramp' };
    scene.add(ramp); worldElements.push(ramp);
}

for(let i=0; i<20; i++) createHouse((Math.random()-0.5)*800, (Math.random()-0.5)*800);
for(let i=0; i<40; i++) createTree((Math.random()-0.5)*1000, (Math.random()-0.5)*1000);
for(let i=0; i<8; i++) createRamp((Math.random()-0.5)*500, (Math.random()-0.5)*500);

let checkpoint;
function createCheckpoint() {
    if(checkpoint) scene.remove(checkpoint);
    checkpoint = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.5, 16, 100), new THREE.MeshBasicMaterial({ color: 0x00f2ff }));
    ring.rotation.x = Math.PI/2; checkpoint.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 300, 32), new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.2 }));
    beam.position.y = 150; checkpoint.add(beam);
    checkpoint.position.set((Math.random()-0.5)*600, 0, (Math.random()-0.5)*600);
    scene.add(checkpoint);
}
createCheckpoint();

// 4. MASHINA (BMW SEDAN)
const car = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.8, 4.6), new THREE.MeshStandardMaterial({ color: 0x001133, metalness: 0.9, roughness: 0.1 }));
body.position.y = 0.8; body.castShadow = true; car.add(body);
const glass = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.7, 2.2), new THREE.MeshStandardMaterial({ color: 0x000000 }));
glass.position.set(0, 1.4, -0.3); car.add(glass);
const fL = new THREE.SpotLight(0xffffff, 0, 100, 0.5); fL.position.set(-0.8, 1, 2.2); car.add(fL); car.add(fL.target); fL.target.position.set(-0.8, 1, 10);
const fR = new THREE.SpotLight(0xffffff, 0, 100, 0.5); fR.position.set(0.8, 1, 2.2); car.add(fR); car.add(fR.target); fR.target.position.set(0.8, 1, 10);

const wheels = [];
const wheelPos = [[-1.2, 0.5, 1.5], [1.2, 0.5, 1.5], [-1.2, 0.5, -1.5], [1.2, 0.5, -1.5]];
wheelPos.forEach(p => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 24), new THREE.MeshStandardMaterial({ color: 0x050505 }));
    w.rotation.z = Math.PI/2; const g = new THREE.Group(); g.add(w); g.position.set(...p); car.add(g); wheels.push(g);
});
scene.add(car);

// 5. BOSHQARUV (Mobil tugmalari to'g'rilandi)
let stats = { speed: 0, rot: 0, points: 0, missions: 0, dy: 0, isAir: false, maxSpeed: 270/420 };
const keys = { w: false, s: false, a: false, d: false };

window.onkeydown = (e) => keys[e.key.toLowerCase()] = true;
window.onkeyup = (e) => keys[e.key.toLowerCase()] = false;

const setupBtn = (id, key) => {
    const el = document.getElementById(id);
    el.addEventListener('touchstart', (e) => { e.preventDefault(); keys[key] = true; }, {passive: false});
    el.addEventListener('touchend', (e) => { e.preventDefault(); keys[key] = false; }, {passive: false});
};
setupBtn('btn-left', 'a'); setupBtn('btn-right', 'd'); setupBtn('btn-gas', 'w'); setupBtn('btn-rev', 's');

function update() {
    if(!gameStarted) return;
    const time = (Date.now() % 120000) / 120000;
    const angle = time * Math.PI * 2;
    skyGroup.rotation.x = angle;
    const isNight = Math.sin(angle) < 0;
    scene.background = new THREE.Color(isNight ? 0x020208 : 0x87ceeb);
    mainLight.intensity = isNight ? 0.2 : 1.5;
    fL.intensity = fR.intensity = isNight ? 100 : 0;
    document.getElementById('time-status').innerText = isNight ? "VAQT: TUN" : "VAQT: KUN";
    windows.forEach(w => w.material.emissive.setHex(isNight ? 0xffff00 : 0x000000));

    if(keys['w']) stats.speed += 0.02; if(keys['s']) stats.speed -= 0.015;
    if(stats.speed > stats.maxSpeed) stats.speed = stats.maxSpeed;
    stats.speed *= 0.985;
    
    const turnFactor = 0.045 * (Math.abs(stats.speed)*4);
    if(keys['a']) { stats.rot += turnFactor; wheels[0].rotation.y = wheels[1].rotation.y = 0.4; }
    else if(keys['d']) { stats.rot -= turnFactor; wheels[0].rotation.y = wheels[1].rotation.y = -0.4; }
    else { wheels[0].rotation.y = wheels[1].rotation.y = 0; }

    car.rotation.y = stats.rot;
    car.translateZ(stats.speed);
    wheels.forEach(w => w.children[0].rotation.x += stats.speed * 2);

    // OVOZ DINAMIKASI
    if(audioCtx) {
        const rpm = Math.abs(stats.speed);
        engineOsc.frequency.setTargetAtTime(45 + rpm * 350, audioCtx.currentTime, 0.1);
        engineLFO.frequency.setTargetAtTime(12 + rpm * 20, audioCtx.currentTime, 0.1);
        
        if((keys['a'] || keys['d']) && Math.abs(stats.speed) > 0.18) {
            driftGain.gain.setTargetAtTime(0.06, audioCtx.currentTime, 0.05);
            stats.points += 0.5;
            // Smoke
            const p = new THREE.Mesh(new THREE.SphereGeometry(0.35), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.5}));
            p.position.set(car.position.x, 0.2, car.position.z); scene.add(p);
            smokeParticles.push({m: p, l: 1.0});
        } else {
            driftGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
        }
    }

    for(let i=smokeParticles.length-1; i>=0; i--) {
        smokeParticles[i].l -= 0.03; smokeParticles[i].m.material.opacity = smokeParticles[i].l;
        if(smokeParticles[i].l <= 0) { scene.remove(smokeParticles[i].m); smokeParticles.splice(i,1); }
    }

    groundTiles.forEach(tile => {
        if(Math.abs(car.position.x - tile.position.x) > tileSize*1.5) tile.position.x += Math.sign(car.position.x - tile.position.x)*tileSize*3;
        if(Math.abs(car.position.z - tile.position.z) > tileSize*1.5) tile.position.z += Math.sign(car.position.z - tile.position.z)*tileSize*3;
    });

    worldElements.forEach(el => {
        const dist = car.position.distanceTo(el.position);
        if(el.userData.type === 'ramp' && dist < 10 && !stats.isAir) { stats.dy = stats.speed * 1.5; stats.isAir = true; }
        else if(dist < 7 && el.userData.type !== 'ramp') stats.speed *= -0.6;
        if(dist > 600) el.position.set(car.position.x + (Math.random()-0.5)*1000, 0, car.position.z + (Math.random()-0.5)*1000);
    });

    if(car.position.y > 0 || stats.dy > 0) { stats.dy -= 0.03; car.position.y += stats.dy; }
    else { car.position.y = 0; stats.dy = 0; stats.isAir = false; }

    if(car.position.distanceTo(checkpoint.position) < 12) { stats.missions++; createCheckpoint(); }

    camera.position.lerp(new THREE.Vector3(0, 10, -22).applyMatrix4(car.matrixWorld), 0.1);
    camera.lookAt(car.position);
    document.getElementById('points').innerText = Math.floor(stats.points);
    document.getElementById('missions').innerText = stats.missions;
    document.getElementById('speed').innerHTML = `${Math.round(stats.speed*420)} <small>KM/H</small>`;
}

function animate() { requestAnimationFrame(animate); update(); renderer.render(scene, camera); }
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});