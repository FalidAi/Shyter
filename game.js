// ============================================================
// CONFIG
// ============================================================
const CONFIG = {
    player: { speed: 8, jump: 9, gravity: 22, radius: 0.45, eyeHeight: 1.7 },
    mouseSensitivity: 0.0022,
    enemy: { speed: 2.6, health: 100, killReward: 300, damage: 12, shootRange: 28 },
    bomb: { timer: 40, plantTime: 3, defuseTime: 10, defuseKitTime: 5 },
    round: { winReward: 3250, lossReward: 1400, time: 115 },
    startingMoney: 800
};

// ============================================================
// WEAPONS & GEAR
// ============================================================
const WEAPONS = {
    usp:      { name: 'USP-S',        cat: 'pistols', damage: 35, fireRate: 400,  magSize: 12,  reserve: 24,  price: 200,  auto: false, recoil: 0.008, color: 0x333333 },
    glock:    { name: 'Glock-18',     cat: 'pistols', damage: 30, fireRate: 200,  magSize: 20,  reserve: 120, price: 200,  auto: false, recoil: 0.012, color: 0x222222 },
    deagle:   { name: 'Desert Eagle', cat: 'pistols', damage: 63, fireRate: 550,  magSize: 7,   reserve: 35,  price: 700,  auto: false, recoil: 0.028, color: 0xC0A060 },
    fiveseven:{ name: 'Five-SeveN',   cat: 'pistols', damage: 32, fireRate: 300,  magSize: 20,  reserve: 100, price: 500,  auto: false, recoil: 0.012, color: 0x555555 },
    ak47:     { name: 'AK-47',        cat: 'rifles',  damage: 36, fireRate: 100,  magSize: 30,  reserve: 90,  price: 2700, auto: true,  recoil: 0.035, color: 0x5C3A1E },
    m4a4:     { name: 'M4A4',         cat: 'rifles',  damage: 33, fireRate: 90,   magSize: 30,  reserve: 90,  price: 3100, auto: true,  recoil: 0.030, color: 0x3A3A3A },
    awp:      { name: 'AWP',          cat: 'rifles',  damage: 115,fireRate: 1500, magSize: 10,  reserve: 30,  price: 4750, auto: false, recoil: 0.065, color: 0x1F3A1F },
    nova:     { name: 'Nova',         cat: 'heavy',   damage: 26, fireRate: 800,  magSize: 8,   reserve: 32,  price: 1050, auto: false, recoil: 0.045, color: 0x4A2A1A },
    negev:    { name: 'Negev',        cat: 'heavy',   damage: 35, fireRate: 90,   magSize: 150, reserve: 200, price: 1700, auto: true,  recoil: 0.050, color: 0x2A2A2A }
};

const GEAR = {
    kevlar:      { name: 'Кевлар',              price: 650,  desc: 'Броня 100' },
    kevlarhelm:  { name: 'Кевлар + Шлем',        price: 1000, desc: 'Броня 100 + шлем' },
    defusekit:   { name: 'Набор сапёра',        price: 400,  desc: 'Разминирование за 5с' },
    ammo:        { name: 'Пополнить патроны',    price: 100,  desc: 'Восстановить запас' }
};

// ============================================================
// GAME STATE
// ============================================================
const G = {
    mode: 'menu',         // menu | playing | shop | paused | roundEnd | gameOver
    round: 1,
    scoreCT: 0,
    scoreT: 0,
    money: CONFIG.startingMoney,
    health: 100,
    armor: 0,
    hasHelmet: false,
    hasDefuseKit: false,
    weapon: 'usp',
    ammo: {},             // {weaponKey: {mag, reserve}}
    enemies: [],
    bomb: null,
    bombSite: null,
    planted: false,
    bombTimer: 0,
    roundTime: CONFIG.round.time,
    roundActive: false,
    lastShot: 0,
    reloading: false,
    reloadEnd: 0,
    canShoot: true,
    kills: 0,
    isGameOver: false,
    defusing: false,
    defuseStart: 0,
    planting: false,
    plantStart: 0
};

// Player state
const player = {
    pos: new THREE.Vector3(0, CONFIG.player.eyeHeight, -42),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    onGround: true,
    radius: CONFIG.player.radius
};

// ============================================================
// THREE.JS SETUP
// ============================================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0xC2B280, 60, 180);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 400);
camera.position.copy(player.pos);
scene.add(camera);

const renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('gameCanvas'),
    antialias: true
});
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.0);
sun.position.set(60, 100, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 300;
sun.shadow.camera.left = -80;
sun.shadow.camera.right = 80;
sun.shadow.camera.top = 80;
sun.shadow.camera.bottom = -80;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x87ceeb, 0xC2B280, 0.4));

// ============================================================
// MAP BUILDING (Mirage-inspired)
// ============================================================
const walls = [];      // collision boxes {x,z,w,d,h,mesh}
const wallMeshes = []; // for raycasting
const mapObjects = new THREE.Group();
scene.add(mapObjects);

function addBox(x, z, w, h, d, color = 0xE8DCC4, y = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapObjects.add(mesh);
    walls.push({ x, z, w, d, h });
    wallMeshes.push(mesh);
    return mesh;
}

function addWall(x, z, w, d, h = 6, color = 0xE8DCC4) {
    return addBox(x, z, w, h, d, color);
}

// Visual decoration (non-colliding)
function addDecor(x, z, w, h, d, color, y = 0) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mapObjects.add(mesh);
    return mesh;
}

function buildMap() {
    // ===== GROUND (sandy) =====
    const groundGeo = new THREE.PlaneGeometry(100, 100);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0xBFA878, roughness: 0.95 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Sandy paths
    addDecor(0, 0, 70, 0.02, 70, 0xA89868, -0.01);

    // ===== OUTER WALLS =====
    addWall(0, -48, 96, 2, 8, 0xDCC8A8);
    addWall(0, 48, 96, 2, 8, 0xDCC8A8);
    addWall(-48, 0, 2, 96, 8, 0xDCC8A8);
    addWall(48, 0, 2, 96, 8, 0xDCC8A8);

    // ===== A SITE (Left side) =====
    // Main building block
    addWall(-38, -5, 12, 30, 8, 0xEADCC0);
    // Back wall
    addWall(-30, -22, 20, 2, 8, 0xEADCC0);
    addWall(-30, 12, 20, 2, 8, 0xEADCC0);
    // A site platform / cover
    addBox(-30, -8, 10, 1.5, 8, 0xD4C4A0, 0);
    // Palace-like building
    addWall(-20, -30, 15, 8, 10, 0xF0E4C8);
    // Site A bomb marker
    addDecor(-30, -8, 4, 0.05, 4, 0xFF3030, 1.55);

    // ===== B SITE (Right side) =====
    addWall(38, -5, 12, 30, 8, 0xEADCC0);
    addWall(30, -22, 20, 2, 8, 0xEADCC0);
    addWall(30, 12, 20, 2, 8, 0xEADCC0);
    addBox(30, -8, 10, 1.5, 8, 0xD4C4A0, 0);
    addWall(20, -30, 15, 8, 10, 0xF0E4C8);
    addDecor(30, -8, 4, 0.05, 4, 0xFF3030, 1.55);

    // ===== MID =====
    // Mid boxes
    addWall(0, -8, 6, 6, 4, 0xE0D0B0);
    addWall(-8, 8, 4, 8, 3, 0xD8C8A8);
    addWall(8, 8, 4, 8, 3, 0xD8C8A8);
    addWall(0, 18, 8, 4, 3.5, 0xDCCCA8);
    // Mid arch / connector
    addWall(-18, 5, 6, 4, 7, 0xE8D8B8);
    addWall(18, 5, 6, 4, 7, 0xE8D8B8);

    // ===== CT SPAWN (South) =====
    addWall(0, 45, 20, 3, 5, 0xD0C0A0);
    addWall(-10, 38, 3, 6, 4, 0xD0C0A0);
    addWall(10, 38, 3, 6, 4, 0xD0C0A0);
    // CT spawn cover
    addWall(-8, 42, 3, 3, 2.5, 0xC8B890);
    addWall(8, 42, 3, 3, 2.5, 0xC8B890);

    // ===== T SPAWN (North) =====
    addWall(0, -45, 20, 3, 5, 0xD0C0A0);
    addWall(-12, -38, 3, 6, 4, 0xD0C0A0);
    addWall(12, -38, 3, 6, 4, 0xD0C0A0);

    // ===== TUNNELS / COVER between sites and mid =====
    // Left path (towards A)
    addWall(-42, 12, 3, 8, 4, 0xDDD0B0);
    addWall(-38, 20, 8, 3, 4, 0xDDD0B0);
    // Right path (towards B)
    addWall(42, 12, 3, 8, 4, 0xDDD0B0);
    addWall(38, 20, 8, 3, 4, 0xDDD0B0);

    // ===== DETAILS: crates =====
    const cratePositions = [
        [-12, -20], [12, -20], [-25, 15], [25, 15],
        [-15, 25], [15, 25], [-35, -15], [35, -15]
    ];
    cratePositions.forEach(([x, z]) => {
        addBox(x, z, 2.5, 2.5, 2.5, 0x8B6F47);
        addBox(x, z, 2.5, 0.15, 2.5, 0x6B4F27, 2.5);
    });
}

buildMap();

// ============================================================
// PLAYER WEAPON VIEWMODEL
// ============================================================
let viewmodel = null;
let viewmodelRecoil = 0;
let viewmodelBob = 0;

function buildViewmodel(weaponKey) {
    if (viewmodel) {
        camera.remove(viewmodel);
        viewmodel = null;
    }
    const wpn = WEAPONS[weaponKey];
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: wpn.color, roughness: 0.5, metalness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6, metalness: 0.3 });

    const isPistol = wpn.cat === 'pistols';
    const isHeavy = wpn.cat === 'heavy';

    if (isPistol) {
        // Slide
        const slide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.32), metal);
        slide.position.set(0, 0, -0.1);
        g.add(slide);
        // Grip
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.18, 0.09), dark);
        grip.position.set(0, -0.13, 0.06);
        grip.rotation.x = 0.2;
        g.add(grip);
        // Trigger guard
        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.08), metal);
        guard.position.set(0, -0.06, -0.02);
        g.add(guard);
    } else if (isHeavy) {
        // Thick body
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.55), metal);
        body.position.set(0, 0, -0.1);
        g.add(body);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.35, 8), dark);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.02, -0.45);
        g.add(barrel);
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.2), dark);
        stock.position.set(0, -0.02, 0.15);
        g.add(stock);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), dark);
        grip.position.set(0, -0.13, 0.02);
        g.add(grip);
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.1), metal);
        mag.position.set(0, -0.12, -0.15);
        g.add(mag);
    } else {
        // Rifle: receiver
        const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.55), metal);
        receiver.position.set(0, 0, -0.05);
        g.add(receiver);
        // Barrel
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), dark);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, 0.01, -0.45);
        g.add(barrel);
        // Stock
        const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.22), dark);
        stock.position.set(0, -0.01, 0.22);
        g.add(stock);
        // Grip
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.07), dark);
        grip.position.set(0, -0.12, 0.02);
        grip.rotation.x = 0.15;
        g.add(grip);
        // Magazine
        const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.09), dark);
        mag.position.set(0, -0.13, -0.15);
        mag.rotation.x = -0.1;
        g.add(mag);
        // Sight
        const sight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.02), dark);
        sight.position.set(0, 0.07, -0.35);
        g.add(sight);
    }

    // Position viewmodel bottom-right of screen
    g.position.set(0.28, -0.22, -0.5);
    g.rotation.y = -0.08;
    g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });

    camera.add(g);
    viewmodel = g;
}

// ============================================================
// HUMAN CHARACTER MODELS
// ============================================================
function createHumanModel(opts = {}) {
    const skin = opts.skin || 0xE0B080;
    const shirt = opts.shirt || 0x5C3A1E;
    const pants = opts.pants || 0x2A2A2A;
    const helmet = opts.helmet !== undefined ? opts.helmet : true;
    const helmetColor = opts.helmetColor || 0x333333;

    const group = new THREE.Group();
    const M = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.1 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.3), M(shirt));
    torso.position.y = 1.25;
    torso.castShadow = true;
    group.add(torso);

    // Vest (extra detail)
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.5, 0.33), M(0x1A1A1A));
    vest.position.y = 1.25;
    vest.castShadow = true;
    group.add(vest);

    // Head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 16), M(skin));
    head.position.y = 1.85;
    head.castShadow = true;
    group.add(head);

    // Helmet
    if (helmet) {
        const helm = new THREE.Mesh(new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), M(helmetColor));
        helm.position.y = 1.88;
        helm.castShadow = true;
        group.add(helm);
    }

    // Arms
    const armGeo = new THREE.BoxGeometry(0.14, 0.65, 0.16);
    const armL = new THREE.Mesh(armGeo, M(shirt));
    armL.position.set(-0.34, 1.25, 0);
    armL.castShadow = true;
    group.add(armL);

    const armR = new THREE.Mesh(armGeo, M(shirt));
    armR.position.set(0.34, 1.25, 0);
    armR.castShadow = true;
    group.add(armR);

    // Hands
    const handGeo = new THREE.BoxGeometry(0.12, 0.12, 0.14);
    const handL = new THREE.Mesh(handGeo, M(0x2A1A10));
    handL.position.set(-0.34, 0.88, 0);
    group.add(handL);
    const handR = new THREE.Mesh(handGeo, M(0x2A1A10));
    handR.position.set(0.34, 0.88, 0);
    group.add(handR);

    // Legs
    const legGeo = new THREE.BoxGeometry(0.2, 0.85, 0.22);
    const legL = new THREE.Mesh(legGeo, M(pants));
    legL.position.set(-0.15, 0.45, 0);
    legL.castShadow = true;
    group.add(legL);

    const legR = new THREE.Mesh(legGeo, M(pants));
    legR.position.set(0.15, 0.45, 0);
    legR.castShadow = true;
    group.add(legR);

    return { group, armL, armR, legL, legR };
}

// ============================================================
// ENEMY (TERRORIST)
// ============================================================
class Terrorist {
    constructor(x, z, isCarrier) {
        this.isCarrier = isCarrier;
        this.alive = true;
        this.health = CONFIG.enemy.health;
        this.speed = CONFIG.enemy.speed * (0.9 + Math.random() * 0.3);
        this.shootCooldown = 1 + Math.random() * 2;
        this.walkPhase = Math.random() * Math.PI * 2;

        const model = createHumanModel({
            shirt: 0x8B5A2B,
            pants: 0x3A2A1A,
            helmetColor: 0x2A2A2A,
            skin: 0xD4A070
        });
        this.model = model;
        this.group = model.group;
        this.group.position.set(x, 0, z);
        scene.add(this.group);

        // Position
        this.pos = new THREE.Vector3(x, 0, z);
        this.target = null;
        this.state = 'advance'; // advance | plant | defend

        // Bomb carrier visual
        if (isCarrier) {
            const bombMesh = new THREE.Mesh(
                new THREE.BoxGeometry(0.35, 0.25, 0.25),
                new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 })
            );
            bombMesh.position.set(0, 1.3, 0.2);
            this.group.add(bombMesh);
            this.bombMesh = bombMesh;
        }
    }

    update(dt) {
        if (!this.alive) return;

        // Walking animation
        this.walkPhase += dt * this.speed * 4;
        const swing = Math.sin(this.walkPhase) * 0.5;
        this.model.legL.rotation.x = swing;
        this.model.legR.rotation.x = -swing;
        this.model.armL.rotation.x = -swing * 0.7;
        this.model.armR.rotation.x = swing * 0.7;

        // Determine behavior
        if (this.state === 'advance') {
            if (!this.target) this.target = chooseBombSite(this);
            this.moveToward(this.target.x, this.target.z, dt);

            if (this.isCarrier && this.reachedTarget(2.5)) {
                this.startPlanting();
            }
        } else if (this.state === 'plant') {
            this.group.rotation.y += dt * 0.5;
            // Plant animation handled by timer in main loop
        } else if (this.state === 'defend') {
            // Look toward player, shoot if visible
            const distToPlayer = this.pos.distanceTo(player.pos);
            if (distToPlayer < CONFIG.enemy.shootRange && hasLOS(this.pos, player.pos)) {
                this.group.lookAt(player.pos.x, this.pos.y, player.pos.z);
                this.shootCooldown -= dt;
                if (this.shootCooldown <= 0) {
                    this.shootCooldown = 0.6 + Math.random() * 0.8;
                    this.shoot();
                }
            } else {
                // Move toward player a bit
                this.moveToward(player.pos.x, player.pos.z, dt, 0.6);
            }
        }

        // Update group position
        this.group.position.copy(this.pos);
    }

    moveToward(tx, tz, dt, speedMul = 1) {
        const dx = tx - this.pos.x;
        const dz = tz - this.pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 0.1) return;

        const sp = this.speed * speedMul;
        const stepX = (dx / dist) * sp * dt;
        const stepZ = (dz / dist) * sp * dt;

        const tryX = this.pos.x + stepX;
        if (!collidesAt(tryX, this.pos.z, 0.4)) this.pos.x = tryX;
        else {
            // Try sliding
            if (!collidesAt(this.pos.x, this.pos.z + stepZ, 0.4)) this.pos.z += stepZ;
        }
        const tryZ = this.pos.z + stepZ;
        if (!collidesAt(this.pos.x, tryZ, 0.4)) this.pos.z = tryZ;

        // Face movement
        this.group.rotation.y = Math.atan2(dx, dz);
    }

    reachedTarget(threshold) {
        if (!this.target) return false;
        const dx = this.pos.x - this.target.x;
        const dz = this.pos.z - this.target.z;
        return Math.sqrt(dx * dx + dz * dz) < threshold;
    }

    startPlanting() {
        this.state = 'plant';
        this.plantStartTime = performance.now();
        G.planting = true;
        G.plantStart = performance.now();
        showActionPrompt('Устанавливает бомбу...');
        showProgress(0);
    }

    shoot() {
        // Hit chance based on distance
        const dist = this.pos.distanceTo(player.pos);
        const hitChance = Math.max(0.15, 0.55 - dist / 60);
        if (Math.random() < hitChance) {
            damagePlayer(CONFIG.enemy.damage);
        }
        // Muzzle flash effect
        showEnemyMuzzle(this.pos);
    }

    takeDamage(amount) {
        this.health -= amount;
        // Flash
        this.group.traverse(o => {
            if (o.isMesh && o.material) {
                if (!o.userData.originalColor) o.userData.originalColor = o.material.color.getHex();
                o.material.color.setHex(0xff4444);
                setTimeout(() => {
                    if (o.material && o.userData.originalColor !== undefined) {
                        o.material.color.setHex(o.userData.originalColor);
                    }
                }, 80);
            }
        });
        if (this.health <= 0) this.die();
    }

    die() {
        this.alive = false;
        // Drop bomb if carrier
        if (this.isCarrier && !G.planted) {
            spawnDroppedBomb(this.pos.clone());
        }
        // Fall animation
        const start = performance.now();
        const anim = () => {
            const t = (performance.now() - start) / 400;
            if (t >= 1) {
                this.group.rotation.x = Math.PI / 2;
                this.group.position.y = 0.3;
                setTimeout(() => scene.remove(this.group), 2000);
                return;
            }
            this.group.rotation.x = (Math.PI / 2) * t;
            this.group.position.y = t * 0.3;
            requestAnimationFrame(anim);
        };
        anim();
        G.kills++;
        addKillFeed('Вы', 'Террорист', 'ct');
    }
}

function showEnemyMuzzle(pos) {
    const light = new THREE.PointLight(0xffaa00, 3, 8);
    light.position.copy(pos);
    light.position.y += 1.5;
    scene.add(light);
    setTimeout(() => scene.remove(light), 60);
}

// ============================================================
// BOMB SYSTEM
// ============================================================
let droppedBomb = null;
let plantedBombMesh = null;

function spawnDroppedBomb(pos) {
    if (droppedBomb || G.planted) return;
    const geo = new THREE.BoxGeometry(0.6, 0.35, 0.4);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0x330000 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 0.18, pos.z);
    mesh.castShadow = true;
    scene.add(mesh);
    droppedBomb = { mesh, pos: mesh.position.clone() };
    addKillFeed('Бомба', 'упала', 't');
}

function plantBomb(site) {
    G.planted = true;
    G.planting = false;
    G.bombTimer = CONFIG.bomb.timer;
    G.bombSite = site;

    // Remove dropped bomb
    if (droppedBomb) {
        scene.remove(droppedBomb.mesh);
        droppedBomb = null;
    }
    // Remove carrier bomb visual
    G.enemies.forEach(e => {
        if (e.alive && e.isCarrier && e.bombMesh) {
            e.group.remove(e.bombMesh);
            e.isCarrier = false;
        }
    });

    // Create planted bomb mesh
    const geo = new THREE.BoxGeometry(0.8, 0.4, 0.5);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xff0000, emissiveIntensity: 0.5 });
    plantedBombMesh = new THREE.Mesh(geo, mat);
    plantedBombMesh.position.set(site.x, 0.2, site.z);
    plantedBombMesh.castShadow = true;
    scene.add(plantedBombMesh);

    // Blinking light
    const light = new THREE.PointLight(0xff0000, 2, 5);
    light.position.set(site.x, 1, site.z);
    plantedBombMesh.userData.light = light;
    scene.add(light);

    showBombBanner();
    addKillFeed('Бомба', 'установлена', 't');

    // All enemies switch to defend
    G.enemies.forEach(e => { if (e.alive) e.state = 'defend'; });
    hideActionPrompt();
    hideProgress();
}

function defuseBomb() {
    G.planted = false;
    G.defusing = false;
    if (plantedBombMesh) {
        if (plantedBombMesh.userData.light) scene.remove(plantedBombMesh.userData.light);
        scene.remove(plantedBombMesh);
        plantedBombMesh = null;
    }
    hideBombBanner();
    hideProgress();
    endRound('CT', 'Бомба разминирована');
}

function explodeBomb() {
    if (!G.planted) return;
    G.planted = false;
    if (plantedBombMesh) {
        if (plantedBombMesh.userData.light) scene.remove(plantedBombMesh.userData.light);
        scene.remove(plantedBombMesh);
        plantedBombMesh = null;
    }
    hideBombBanner();
    // Explosion visual
    const light = new THREE.PointLight(0xff8800, 15, 40);
    light.position.set(G.bombSite.x, 3, G.bombSite.z);
    scene.add(light);
    setTimeout(() => scene.remove(light), 800);
    endRound('T', 'Бомба взорвалась');
}

// ============================================================
// ROUND MANAGEMENT
// ============================================================
const bombSites = [
    { name: 'A', x: -30, z: -8 },
    { name: 'B', x: 30, z: -8 }
];

function chooseBombSite(enemy) {
    // Choose site that has fewer enemies nearby, or random
    return Math.random() < 0.5 ? bombSites[0] : bombSites[1];
}

function startRound() {
    G.roundActive = true;
    G.roundTime = CONFIG.round.time;
    G.planted = false;
    G.bombTimer = 0;
    G.planting = false;
    G.defusing = false;
    G.bombSite = null;
    G.isGameOver = false;

    // Clear old enemies
    G.enemies.forEach(e => {
        if (e.group.parent) scene.remove(e.group);
    });
    G.enemies = [];

    // Clear dropped bomb
    if (droppedBomb) { scene.remove(droppedBomb.mesh); droppedBomb = null; }
    if (plantedBombMesh) {
        if (plantedBombMesh.userData.light) scene.remove(plantedBombMesh.userData.light);
        scene.remove(plantedBombMesh);
        plantedBombMesh = null;
    }

    // Reset player position
    player.pos.set(0, CONFIG.player.eyeHeight, 42);
    player.vel.set(0, 0, 0);
    player.yaw = Math.PI; // Face north
    player.pitch = 0;

    // Reset ammo (refill mags from reserve)
    reloadAllWeapons();

    // Spawn enemies
    spawnEnemies();

    hideRoundEnd();
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('crosshair').classList.remove('hidden');

    requestPointerLock();
    updateHUD();
}

function spawnEnemies() {
    const count = Math.min(3 + Math.floor(G.round / 2), 7);
    const tSpawn = { x: 0, z: -42 };

    for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const r = 3 + Math.random() * 3;
        const x = tSpawn.x + Math.cos(angle) * r;
        const z = tSpawn.z + Math.sin(angle) * r;
        const enemy = new Terrorist(x, z, i === 0);
        G.enemies.push(enemy);
    }
}

function endRound(winner, reason) {
    if (!G.roundActive) return;
    G.roundActive = false;

    let reward;
    if (winner === 'CT') {
        G.scoreCT++;
        reward = CONFIG.round.winReward;
    } else {
        G.scoreT++;
        reward = CONFIG.round.lossReward;
    }
    G.money = Math.min(16000, G.money + reward);

    G.lastRoundWinner = winner;
    G.lastRoundReward = reward;
    G.lastRoundReason = reason;

    showRoundEnd(winner, reason, reward);
    exitPointerLock();
    hideBombBanner();
    hideActionPrompt();
    hideProgress();
}

function showRoundEnd(winner, reason, reward) {
    G.mode = 'roundEnd';
    const el = document.getElementById('roundEndScreen');
    const resultEl = document.getElementById('roundResult');
    resultEl.textContent = winner === 'CT' ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
    resultEl.className = winner === 'CT' ? 'win' : 'lose';
    document.getElementById('roundReason').textContent = reason;
    document.getElementById('roundReward').textContent = (reward >= 0 ? '+' : '') + '$' + reward;
    document.getElementById('roundKills').textContent = G.kills;
    el.classList.remove('hidden');
}

function hideRoundEnd() {
    document.getElementById('roundEndScreen').classList.add('hidden');
}

// ============================================================
// PLAYER
// ============================================================
function updatePlayer(dt) {
    // Reset velocity XZ
    const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));

    let moveX = 0, moveZ = 0;
    if (keys['KeyW']) { moveX += forward.x; moveZ += forward.z; }
    if (keys['KeyS']) { moveX -= forward.x; moveZ -= forward.z; }
    if (keys['KeyA']) { moveX -= right.x; moveZ -= right.z; }
    if (keys['KeyD']) { moveX += right.x; moveZ += right.z; }

    const len = Math.sqrt(moveX * moveX + moveZ * moveZ);
    if (len > 0) { moveX /= len; moveZ /= len; }

    const speed = CONFIG.player.speed;
    const stepX = moveX * speed * dt;
    const stepZ = moveZ * speed * dt;

    // Collision-resolved movement
    const newX = player.pos.x + stepX;
    if (!collidesAt(newX, player.pos.z, player.radius)) player.pos.x = newX;
    const newZ = player.pos.z + stepZ;
    if (!collidesAt(player.pos.x, newZ, player.radius)) player.pos.z = newZ;

    // Boundary
    player.pos.x = Math.max(-46, Math.min(46, player.pos.x));
    player.pos.z = Math.max(-46, Math.min(46, player.pos.z));

    // Jump & gravity
    if (keys['Space'] && player.onGround) {
        player.vel.y = CONFIG.player.jump;
        player.onGround = false;
    }
    player.vel.y -= CONFIG.player.gravity * dt;
    player.pos.y += player.vel.y * dt;

    if (player.pos.y < CONFIG.player.eyeHeight) {
        player.pos.y = CONFIG.player.eyeHeight;
        player.vel.y = 0;
        player.onGround = true;
    }

    // Camera
    camera.position.copy(player.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;

    // Viewmodel bob & recoil
    if (viewmodel) {
        viewmodelBob += dt * (len > 0 ? 12 : 4);
        const bobAmt = len > 0 ? 0.008 : 0.002;
        viewmodel.position.x = 0.28 + Math.sin(viewmodelBob) * bobAmt;
        viewmodel.position.y = -0.22 + Math.abs(Math.cos(viewmodelBob)) * bobAmt;
        viewmodelRecoil = Math.max(0, viewmodelRecoil - dt * 15);
        viewmodel.position.z = -0.5 + viewmodelRecoil * 0.15;
        viewmodel.rotation.x = viewmodelRecoil * 0.3;
    }
}

function collidesAt(x, z, radius) {
    for (const w of walls) {
        const closestX = Math.max(w.x - w.w / 2, Math.min(x, w.x + w.w / 2));
        const closestZ = Math.max(w.z - w.d / 2, Math.min(z, w.z + w.d / 2));
        const dx = x - closestX;
        const dz = z - closestZ;
        if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
}

// ============================================================
// SHOOTING
// ============================================================
const raycaster = new THREE.Raycaster();

function tryShoot() {
    if (G.mode !== 'playing' || !G.roundActive) return;
    if (G.reloading) return;
    const wpn = WEAPONS[G.weapon];
    const ws = G.ammo[G.weapon];
    if (!ws) return;

    const now = performance.now();
    if (now - G.lastShot < wpn.fireRate) return;
    if (ws.mag <= 0) { startReload(); return; }

    G.lastShot = now;
    ws.mag--;
    updateHUD();
    viewmodelRecoil = 1;

    // Muzzle flash light
    const flash = new THREE.PointLight(0xffaa00, 2, 6);
    flash.position.copy(player.pos);
    flash.position.add(new THREE.Vector3(-Math.sin(player.yaw) * 1.5, -0.2, -Math.cos(player.yaw) * 1.5));
    scene.add(flash);
    setTimeout(() => scene.remove(flash), 40);

    // Recoil on aim
    player.pitch += wpn.recoil * 0.3;
    player.yaw += (Math.random() - 0.5) * wpn.recoil * 0.2;
    player.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, player.pitch));

    // Raycast for enemies
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const ray = raycaster.ray;

    let closest = null;
    let closestDist = Infinity;

    for (const e of G.enemies) {
        if (!e.alive) continue;
        const enemyCenter = e.pos.clone();
        enemyCenter.y += 1.2;

        const toEnemy = enemyCenter.clone().sub(player.pos);
        const dist = toEnemy.length();
        if (dist > 120) continue;
        toEnemy.normalize();
        const dot = ray.direction.dot(toEnemy);

        // Precision based on distance
        const threshold = dist < 10 ? 0.985 : dist < 30 ? 0.975 : 0.96;
        if (dot > threshold && dist < closestDist) {
            if (hasLOS(player.pos, enemyCenter)) {
                closest = e;
                closestDist = dist;
            }
        }
    }

    if (closest) {
        closest.takeDamage(wpn.damage);
        showHitmarker();
        if (closest.health <= 0) {
            G.money += CONFIG.enemy.killReward;
        }
    }
}

function hasLOS(from, to) {
    const dir = to.clone().sub(from);
    const dist = dir.length();
    dir.normalize();
    const ray = new THREE.Raycaster(from.clone(), dir, 0, dist);
    const hits = ray.intersectObjects(wallMeshes, false);
    return hits.length === 0;
}

// ============================================================
// RELOADING
// ============================================================
function startReload() {
    if (G.reloading) return;
    const ws = G.ammo[G.weapon];
    if (!ws || ws.mag >= WEAPONS[G.weapon].magSize || ws.reserve <= 0) return;
    G.reloading = true;
    G.reloadEnd = performance.now() + 1800;
    updateHUD();
    setTimeout(() => {
        if (!G.reloading) return;
        const need = WEAPONS[G.weapon].magSize - ws.mag;
        const take = Math.min(need, ws.reserve);
        ws.mag += take;
        ws.reserve -= take;
        G.reloading = false;
        updateHUD();
    }, 1800);
}

function reloadAllWeapons() {
    Object.keys(G.ammo).forEach(k => {
        const w = WEAPONS[k];
        G.ammo[k].mag = w.magSize;
        G.ammo[k].reserve = w.reserve;
    });
    if (!G.ammo[G.weapon]) {
        G.ammo[G.weapon] = { mag: WEAPONS[G.weapon].magSize, reserve: WEAPONS[G.weapon].reserve };
    }
}

function switchWeapon(key) {
    if (G.weapon === key) return;
    if (!G.ammo[key]) G.ammo[key] = { mag: WEAPONS[key].magSize, reserve: WEAPONS[key].reserve };
    G.weapon = key;
    buildViewmodel(key);
    G.reloading = false;
    updateHUD();
}

// ============================================================
// INPUT
// ============================================================
const keys = {};
let pointerLocked = false;

function requestPointerLock() {
    document.body.requestPointerLock();
}
function exitPointerLock() {
    if (document.pointerLockElement) document.exitPointerLock();
}

document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === document.body;
    if (!pointerLocked && G.mode === 'playing' && G.roundActive) {
        // Paused
        showPause();
    }
});

document.addEventListener('mousemove', (e) => {
    if (!pointerLocked || G.mode !== 'playing') return;
    player.yaw -= e.movementX * CONFIG.mouseSensitivity;
    player.pitch -= e.movementY * CONFIG.mouseSensitivity;
    player.pitch = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, player.pitch));
});

let mouseDown = false;
document.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
        if (G.mode === 'playing' && pointerLocked) {
            mouseDown = true;
            tryShoot();
        }
    }
});
document.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseDown = false;
});

document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyR' && G.mode === 'playing') startReload();
    if (e.code === 'KeyB' && G.mode === 'playing') openShop();
    if (e.code === 'KeyE' && G.mode === 'playing') tryAction();
    if (e.code === 'Escape' && G.mode === 'playing') showPause();
    if (e.code === 'Digit1' && G.mode === 'playing') switchToSlot('pistols');
    if (e.code === 'Digit2' && G.mode === 'playing') switchToSlot('rifles');
    if (e.code === 'Digit3' && G.mode === 'playing') switchToSlot('heavy');
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });
document.addEventListener('contextmenu', (e) => e.preventDefault());

function switchToSlot(cat) {
    const owned = Object.keys(G.ammo).filter(k => WEAPONS[k].cat === cat);
    if (owned.length === 0) return;
    // Prefer highest tier (most expensive)
    owned.sort((a, b) => WEAPONS[b].price - WEAPONS[a].price);
    switchWeapon(owned[0]);
}

// ============================================================
// ACTION (plant / defuse)
// ============================================================
function tryAction() {
    if (!G.roundActive) return;
    // Defuse
    if (G.planted && !G.defusing) {
        const dist = player.pos.distanceTo(new THREE.Vector3(G.bombSite.x, 1, G.bombSite.z));
        if (dist < 3) {
            startDefusing();
        }
    }
}

function startDefusing() {
    G.defusing = true;
    G.defuseStart = performance.now();
    G.defuseDuration = (G.hasDefuseKit ? CONFIG.bomb.defuseKitTime : CONFIG.bomb.defuseTime) * 1000;
    showActionPrompt('Разминирование...');
    showProgress(0);
}

// ============================================================
// DAMAGE
// ============================================================
function damagePlayer(amount) {
    if (G.armor > 0) {
        const absorbed = Math.min(G.armor, amount * 0.5);
        G.armor -= absorbed;
        amount -= absorbed;
    }
    G.health -= amount;
    // Vignette
    const v = document.getElementById('damageVignette');
    v.classList.add('active');
    setTimeout(() => v.classList.remove('active'), 150);
    updateHUD();
    if (G.health <= 0) {
        G.health = 0;
        updateHUD();
        endRound('T', 'Вы погибли');
    }
}

// ============================================================
// HUD UPDATE
// ============================================================
function updateHUD() {
    document.getElementById('healthText').textContent = Math.ceil(G.health);
    document.getElementById('armorText').textContent = Math.ceil(G.armor);
    document.getElementById('moneyText').textContent = G.money;
    document.getElementById('scoreCT').textContent = G.scoreCT;
    document.getElementById('scoreT').textContent = G.scoreT;

    const ws = G.ammo[G.weapon] || { mag: 0, reserve: 0 };
    document.getElementById('ammoText').textContent = ws.mag;
    document.getElementById('reserveText').textContent = ws.reserve;
    document.getElementById('weaponName').textContent = WEAPONS[G.weapon].name;

    const m = Math.floor(G.roundTime / 60);
    const s = Math.floor(G.roundTime % 60).toString().padStart(2, '0');
    document.getElementById('roundTimer').textContent = `${m}:${s}`;
}

function showHitmarker() {
    const el = document.getElementById('hitmarker');
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 100);
}

function showActionPrompt(text) {
    document.getElementById('actionText').textContent = text;
    document.getElementById('actionPrompt').classList.remove('hidden');
}
function hideActionPrompt() {
    document.getElementById('actionPrompt').classList.add('hidden');
}
function showProgress(pct) {
    document.getElementById('progressBar').classList.remove('hidden');
    document.getElementById('progressFill').style.width = pct + '%';
}
function hideProgress() {
    document.getElementById('progressBar').classList.add('hidden');
}
function showBombBanner() {
    document.getElementById('bombBanner').classList.remove('hidden');
}
function hideBombBanner() {
    document.getElementById('bombBanner').classList.add('hidden');
}

function addKillFeed(killer, victim, side) {
    const feed = document.getElementById('killFeed');
    const item = document.createElement('div');
    item.className = 'killfeed-item ' + side;
    item.textContent = `${killer} → ${victim}`;
    feed.appendChild(item);
    setTimeout(() => item.remove(), 4000);
}

// ============================================================
// SHOP
// ============================================================
function openShop() {
    if (G.mode !== 'playing') return;
    G.mode = 'shop';
    exitPointerLock();
    document.getElementById('shopScreen').classList.remove('hidden');
    document.getElementById('shopMoney').textContent = G.money;
    renderShop('pistols');
}

function closeShop() {
    document.getElementById('shopScreen').classList.add('hidden');
    G.mode = 'playing';
    requestPointerLock();
}

function renderShop(cat) {
    const grid = document.getElementById('shopGrid');
    grid.innerHTML = '';
    document.getElementById('shopMoney').textContent = G.money;

    if (cat === 'gear') {
        Object.keys(GEAR).forEach(key => {
            const g = GEAR[key];
            const item = document.createElement('div');
            item.className = 'shop-item';
            const owned = (key === 'kevlar' && G.armor > 0) ||
                          (key === 'kevlarhelm' && G.armor > 0 && G.hasHelmet) ||
                          (key === 'defusekit' && G.hasDefuseKit);
            const affordable = G.money >= g.price;
            if (owned) item.classList.add('owned');
            else if (!affordable) item.classList.add('disabled');
            item.innerHTML = `
                <div class="item-name">${g.name}</div>
                <div class="item-price">${owned ? 'КУПЛЕНО' : '$' + g.price}</div>
                <div class="item-desc">${g.desc}</div>
            `;
            if (!owned && affordable) {
                item.addEventListener('click', () => { buyGear(key); renderShop(cat); });
            }
            grid.appendChild(item);
        });
        return;
    }

    Object.keys(WEAPONS).forEach(key => {
        const w = WEAPONS[key];
        if (w.cat !== cat) return;
        const item = document.createElement('div');
        item.className = 'shop-item';
        const owned = !!G.ammo[key];
        const affordable = G.money >= w.price;
        if (owned) item.classList.add('owned');
        else if (!affordable) item.classList.add('disabled');
        item.innerHTML = `
            <div class="item-name">${w.name}</div>
            <div class="item-price">${owned ? 'КУПЛЕНО' : '$' + w.price}</div>
            <div class="item-desc">Урон: ${w.damage} | Маг: ${w.magSize} | ${w.auto ? 'Авто' : 'Одиноч.'}</div>
        `;
        if (!owned && affordable) {
            item.addEventListener('click', () => { buyWeapon(key); renderShop(cat); });
        } else if (owned) {
            item.addEventListener('click', () => { switchWeapon(key); closeShop(); });
        }
        grid.appendChild(item);
    });
}

function buyWeapon(key) {
    const w = WEAPONS[key];
    if (G.money < w.price) return;
    G.money -= w.price;
    G.ammo[key] = { mag: w.magSize, reserve: w.reserve };
    switchWeapon(key);
    updateHUD();
    document.getElementById('shopMoney').textContent = G.money;
}

function buyGear(key) {
    const g = GEAR[key];
    if (G.money < g.price) return;
    G.money -= g.price;
    if (key === 'kevlar') { G.armor = 100; G.hasHelmet = false; }
    if (key === 'kevlarhelm') { G.armor = 100; G.hasHelmet = true; }
    if (key === 'defusekit') G.hasDefuseKit = true;
    if (key === 'ammo') {
        Object.keys(G.ammo).forEach(k => {
            const w = WEAPONS[k];
            G.ammo[k].reserve = w.reserve;
        });
    }
    updateHUD();
    document.getElementById('shopMoney').textContent = G.money;
}

document.querySelectorAll('.shop-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.shop-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        renderShop(tab.dataset.cat);
    });
});

// ============================================================
// PAUSE
// ============================================================
function showPause() {
    if (G.mode !== 'playing') return;
    G.mode = 'paused';
    exitPointerLock();
    document.getElementById('pauseScreen').classList.remove('hidden');
}
function hidePause() {
    document.getElementById('pauseScreen').classList.add('hidden');
    G.mode = 'playing';
    requestPointerLock();
}

// ============================================================
// MAIN LOOP
// ============================================================
let lastTime = performance.now();

function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (G.mode === 'menu') {
        // Slow camera pan for menu
        const t = now / 1000;
        camera.position.set(Math.sin(t * 0.1) * 30, 20, Math.cos(t * 0.1) * 30);
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        return;
    }

    if (G.mode === 'paused' || G.mode === 'shop' || G.mode === 'roundEnd' || G.mode === 'gameOver') {
        renderer.render(scene, camera);
        return;
    }

    if (G.mode !== 'playing') {
        renderer.render(scene, camera);
        return;
    }

    // === Playing ===

    // Auto-fire
    if (mouseDown && pointerLocked) {
        const wpn = WEAPONS[G.weapon];
        if (wpn.auto) tryShoot();
    }

    // Update player
    updatePlayer(dt);

    // Update enemies
    G.enemies.forEach(e => e.update(dt));

    // Update bomb timer
    if (G.planted) {
        G.bombTimer -= dt;
        if (G.bombTimer <= 0) {
            G.bombTimer = 0;
            explodeBomb();
        }
        document.getElementById('bombTimerDisplay').textContent = G.bombTimer.toFixed(1);
        // Blink
        if (plantedBombMesh) {
            const intensity = (Math.sin(now / 100) + 1) * 0.5;
            plantedBombMesh.material.emissiveIntensity = 0.3 + intensity * 0.7;
            if (plantedBombMesh.userData.light) {
                plantedBombMesh.userData.light.intensity = 1 + intensity * 3;
            }
        }
    }

    // Round timer
    G.roundTime -= dt;
    if (G.roundTime <= 0 && G.roundActive && !G.planted) {
        G.roundTime = 0;
        endRound('CT', 'Время вышло - террористы не установили бомбу');
    }
    updateHUD();

    // Planting timer
    if (G.planting) {
        const carrier = G.enemies.find(e => e.alive && e.state === 'plant');
        if (!carrier) {
            G.planting = false;
            hideProgress();
            hideActionPrompt();
        } else {
            const elapsed = (performance.now() - G.plantStart) / 1000;
            const pct = Math.min(100, (elapsed / CONFIG.bomb.plantTime) * 100);
            showProgress(pct);
            if (elapsed >= CONFIG.bomb.plantTime) {
                plantBomb(carrier.target);
            }
        }
    }

    // Defusing timer
    if (G.defusing && G.planted) {
        const dist = player.pos.distanceTo(new THREE.Vector3(G.bombSite.x, 1, G.bombSite.z));
        if (dist > 3.5) {
            G.defusing = false;
            hideProgress();
            hideActionPrompt();
        } else if (!keys['KeyE']) {
            G.defusing = false;
            hideProgress();
            hideActionPrompt();
        } else {
            const elapsed = performance.now() - G.defuseStart;
            const pct = Math.min(100, (elapsed / G.defuseDuration) * 100);
            showProgress(pct);
            if (elapsed >= G.defuseDuration) {
                defuseBomb();
            }
        }
    }

    // Defuse prompt
    if (G.planted && !G.defusing) {
        const dist = player.pos.distanceTo(new THREE.Vector3(G.bombSite.x, 1, G.bombSite.z));
        if (dist < 3) {
            showActionPrompt('Удерживайте E для разминирования');
        } else {
            hideActionPrompt();
        }
    }

    // Check win conditions
    if (G.roundActive && !G.planted) {
        const aliveEnemies = G.enemies.filter(e => e.alive).length;
        if (aliveEnemies === 0 && !G.planting) {
            endRound('CT', 'Все террористы уничтожены');
        }
    }

    // Render
    renderer.render(scene, camera);
}

// ============================================================
// MENU & INIT
// ============================================================
document.getElementById('playBtn').addEventListener('click', () => {
    document.getElementById('mainMenu').classList.add('hidden');
    startGame();
});

document.getElementById('controlsBtn').addEventListener('click', () => {
    document.getElementById('controlsPanel').classList.toggle('hidden');
});

document.getElementById('closeShopBtn').addEventListener('click', closeShop);
document.getElementById('nextRoundBtn').addEventListener('click', () => {
    G.round++;
    startRound();
});
document.getElementById('resumeBtn').addEventListener('click', hidePause);

function startGame() {
    G.mode = 'playing';
    G.round = 1;
    G.scoreCT = 0;
    G.scoreT = 0;
    G.money = CONFIG.startingMoney;
    G.health = 100;
    G.armor = 0;
    G.hasHelmet = false;
    G.hasDefuseKit = false;
    G.kills = 0;
    G.weapon = 'usp';
    G.ammo = {
        usp: { mag: 12, reserve: 24 }
    };
    buildViewmodel('usp');
    startRound();
}

// Window resize
addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});

// Start the loop
requestAnimationFrame(gameLoop);
