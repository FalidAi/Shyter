// Game Configuration
const config = {
    playerSpeed: 5,
    jumpHeight: 8,
    mouseSensitivity: 0.002,
    maxHealth: 100,
    maxAmmo: 30,
    maxReserveAmmo: 120,
    reloadTime: 2000,
    shootCooldown: 100,
    enemySpeed: 2,
    enemySpawnRadius: 50,
    enemyKillScore: 100,
    waveClearScore: 500,
    enemiesPerWave: 5,
    waveEnemyIncrease: 3
};

// Game State
let gameState = {
    health: config.maxHealth,
    ammo: config.maxAmmo,
    reserveAmmo: config.maxReserveAmmo,
    score: 0,
    wave: 1,
    enemies: [],
    isGameOver: false,
    isReloading: false,
    canShoot: true
};

// Scene Setup
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 0, 200);

// Camera Setup (First Person)
const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);
camera.position.set(0, 5, 0);

// Renderer Setup
const renderer = new THREE.WebGLRenderer({
    canvas: document.getElementById('gameCanvas'),
    antialias: true
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Lighting
const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
directionalLight.position.set(50, 100, 50);
directionalLight.castShadow = true;
directionalLight.shadow.mapSize.width = 2048;
directionalLight.shadow.mapSize.height = 2048;
directionalLight.shadow.camera.near = 0.5;
directionalLight.shadow.camera.far = 500;
directionalLight.shadow.camera.left = -100;
directionalLight.shadow.camera.right = 100;
directionalLight.shadow.camera.top = 100;
directionalLight.shadow.camera.bottom = -100;
scene.add(directionalLight);

// Create Ground
const groundGeometry = new THREE.PlaneGeometry(200, 200);
const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x4a5d23,
    roughness: 0.8,
    metalness: 0.2
});
const ground = new THREE.Mesh(groundGeometry, groundMaterial);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Create Obstacles/Walls
const obstacles = [];
const obstaclePositions = [
    { x: 20, z: 20, size: 5 },
    { x: -20, z: 20, size: 5 },
    { x: 20, z: -20, size: 5 },
    { x: -20, z: -20, size: 5 },
    { x: 0, z: 30, size: 8 },
    { x: 0, z: -30, size: 8 },
    { x: 30, z: 0, size: 8 },
    { x: -30, z: 0, size: 8 }
];

obstaclePositions.forEach(pos => {
    const obstacleGeometry = new THREE.BoxGeometry(pos.size, pos.size, pos.size);
    const obstacleMaterial = new THREE.MeshStandardMaterial({
        color: 0x8b7355,
        roughness: 0.7,
        metalness: 0.1
    });
    const obstacle = new THREE.Mesh(obstacleGeometry, obstacleMaterial);
    obstacle.position.set(pos.x, pos.size / 2, pos.z);
    obstacle.castShadow = true;
    obstacle.receiveShadow = true;
    scene.add(obstacle);
    obstacles.push(obstacle);
});

// Player Controls
const keys = {};
const mouse = { x: 0, y: 0 };
let pitch = 0;
let yaw = 0;
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();
let isOnGround = false;

// Event Listeners
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyR' && !gameState.isReloading) {
        reload();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

document.addEventListener('mousemove', (e) => {
    if (gameState.isGameOver) return;
    
    const deltaX = e.movementX || 0;
    const deltaY = e.movementY || 0;
    
    yaw -= deltaX * config.mouseSensitivity;
    pitch -= deltaY * config.mouseSensitivity;
    pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
});

document.addEventListener('mousedown', (e) => {
    if (e.button === 0 && !gameState.isGameOver) {
        shoot();
    }
});

// Prevent context menu on right click
document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});

// Window resize handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Game Start/Restart
document.getElementById('startButton').addEventListener('click', startGame);
document.getElementById('restartButton').addEventListener('click', () => {
    location.reload();
});

// Player Movement
function updatePlayerMovement(deltaTime) {
    direction.set(0, 0, 0);
    
    if (keys['KeyW']) direction.z -= 1;
    if (keys['KeyS']) direction.z += 1;
    if (keys['KeyA']) direction.x -= 1;
    if (keys['KeyD']) direction.x += 1;
    
    direction.normalize();
    
    // Apply rotation to movement direction
    const yawCos = Math.cos(yaw);
    const yawSin = Math.sin(yaw);
    
    const moveX = direction.x * yawCos - direction.z * yawSin;
    const moveZ = direction.x * yawSin + direction.z * yawCos;
    
    velocity.x = moveX * config.playerSpeed;
    velocity.z = moveZ * config.playerSpeed;
    
    // Jump
    if (keys['Space'] && isOnGround) {
        velocity.y = config.jumpHeight;
        isOnGround = false;
    }
    
    // Apply gravity
    velocity.y -= 20 * deltaTime;
    
    // Update camera position
    camera.position.add(velocity.clone().multiplyScalar(deltaTime));
    
    // Ground collision
    if (camera.position.y < 5) {
        camera.position.y = 5;
        velocity.y = 0;
        isOnGround = true;
    }
    
    // Boundary check
    const boundary = 90;
    camera.position.x = Math.max(-boundary, Math.min(boundary, camera.position.x));
    camera.position.z = Math.max(-boundary, Math.min(boundary, camera.position.z));
    
    // Apply camera rotation
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    
    // Damping
    velocity.multiplyScalar(0.9);
}

// Shooting System
const raycaster = new THREE.Raycaster();
const shootDirection = new THREE.Vector3();

function shoot() {
    if (gameState.isGameOver || gameState.isReloading || !gameState.canShoot) return;
    if (gameState.ammo <= 0) {
        reload();
        return;
    }
    
    gameState.ammo--;
    gameState.canShoot = false;
    
    // Get shoot direction from camera
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const ray = raycaster.ray;
    
    // Check for enemy hits
    let closestEnemy = null;
    let closestDistance = Infinity;
    
    gameState.enemies.forEach(enemy => {
        if (!enemy.alive) return;
        
        const enemyPosition = enemy.mesh.position;
        const toEnemy = enemyPosition.clone().sub(camera.position).normalize();
        const dot = ray.direction.dot(toEnemy);
        
        if (dot > 0.9) {
            const distance = camera.position.distanceTo(enemyPosition);
            if (distance < closestDistance && distance < 100) {
                closestDistance = distance;
                closestEnemy = enemy;
            }
        }
    
    });
    
    if (closestEnemy) {
        killEnemy(closestEnemy);
    }
    
    // Visual feedback (muzzle flash effect)
    showMuzzleFlash();
    
    // Update HUD
    updateHUD();
    
    // Cooldown
    setTimeout(() => {
        gameState.canShoot = true;
    }, config.shootCooldown);
}

function showMuzzleFlash() {
    // Simple visual feedback - could be enhanced with particles
    const flash = document.createElement('div');
    flash.style.position = 'absolute';
    flash.style.top = '50%';
    flash.style.left = '50%';
    flash.style.transform = 'translate(-50%, -50%)';
    flash.style.width = '10px';
    flash.style.height = '10px';
    flash.style.borderRadius = '50%';
    flash.style.background = '#ffff00';
    flash.style.boxShadow = '0 0 20px #ffff00';
    flash.style.pointerEvents = 'none';
    flash.style.zIndex = '60';
    document.body.appendChild(flash);
    
    setTimeout(() => {
        flash.remove();
    }, 50);
}

function reload() {
    if (gameState.isReloading || gameState.reserveAmmo === 0) return;
    if (gameState.ammo === config.maxAmmo) return;
    
    gameState.isReloading = true;
    
    setTimeout(() => {
        const needed = config.maxAmmo - gameState.ammo;
        const available = Math.min(needed, gameState.reserveAmmo);
        gameState.ammo += available;
        gameState.reserveAmmo -= available;
        gameState.isReloading = false;
        updateHUD();
    }, config.reloadTime);
}

// Enemy System
class Enemy {
    constructor(x, z) {
        this.mesh = new THREE.Group();
        
        // Enemy body
        const bodyGeometry = new THREE.BoxGeometry(2, 4, 2);
        const bodyMaterial = new THREE.MeshStandardMaterial({
            color: 0xff0000,
            roughness: 0.7
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.castShadow = true;
        body.receiveShadow = true;
        body.position.y = 2;
        this.mesh.add(body);
        
        // Enemy head
        const headGeometry = new THREE.SphereGeometry(0.8, 16, 16);
        const headMaterial = new THREE.MeshStandardMaterial({
            color: 0xff4444,
            roughness: 0.6
        });
        const head = new THREE.Mesh(headGeometry, headMaterial);
        head.castShadow = true;
        head.position.y = 4.5;
        this.mesh.add(head);
        
        this.mesh.position.set(x, 0, z);
        this.mesh.rotation.y = Math.random() * Math.PI * 2;
        scene.add(this.mesh);
        
        this.alive = true;
        this.health = 1;
        this.speed = config.enemySpeed;
        this.moveDirection = new THREE.Vector2(
            Math.random() - 0.5,
            Math.random() - 0.5
        ).normalize();
        this.lastDirectionChange = 0;
    }
    
    update(deltaTime) {
        if (!this.alive) return;
        
        // Simple AI: move towards player, change direction occasionally
        const time = Date.now();
        if (time - this.lastDirectionChange > 2000 + Math.random() * 3000) {
            const toPlayer = new THREE.Vector2(
                camera.position.x - this.mesh.position.x,
                camera.position.z - this.mesh.position.z
            ).normalize();
            
            this.moveDirection.lerp(toPlayer, 0.5);
            this.moveDirection.normalize();
            this.lastDirectionChange = time;
        }
        
        // Move enemy
        this.mesh.position.x += this.moveDirection.x * this.speed * deltaTime;
        this.mesh.position.z += this.moveDirection.y * this.speed * deltaTime;
        
        // Boundary check
        const boundary = 90;
        this.mesh.position.x = Math.max(-boundary, Math.min(boundary, this.mesh.position.x));
        this.mesh.position.z = Math.max(-boundary, Math.min(boundary, this.mesh.position.z));
        
        // Rotate to face movement direction
        this.mesh.rotation.y = Math.atan2(this.moveDirection.x, this.moveDirection.y);
        
        // Check collision with player
        const distanceToPlayer = camera.position.distanceTo(this.mesh.position);
        if (distanceToPlayer < 3) {
            takeDamage(10 * deltaTime);
        }
    }
    
    die() {
        this.alive = false;
        // Death animation
        const deathAnimation = () => {
            if (this.mesh.rotation.x < Math.PI / 2) {
                this.mesh.rotation.x += 0.1;
                requestAnimationFrame(deathAnimation);
            } else {
                // Remove after animation
                setTimeout(() => {
                    scene.remove(this.mesh);
                }, 1000);
            }
        };
        deathAnimation();
    }
}

function spawnEnemy() {
    const angle = Math.random() * Math.PI * 2;
    const distance = config.enemySpawnRadius;
    const x = camera.position.x + Math.cos(angle) * distance;
    const z = camera.position.z + Math.sin(angle) * distance;
    
    const enemy = new Enemy(x, z);
    gameState.enemies.push(enemy);
}

function killEnemy(enemy) {
    enemy.die();
    gameState.score += config.enemyKillScore;
    updateHUD();
}

function spawnWave() {
    const enemyCount = config.enemiesPerWave + (gameState.wave - 1) * config.waveEnemyIncrease;
    
    for (let i = 0; i < enemyCount; i++) {
        setTimeout(() => {
            spawnEnemy();
        }, i * 500);
    }
}

// Health System
function takeDamage(amount) {
    gameState.health -= amount;
    if (gameState.health <= 0) {
        gameState.health = 0;
        gameOver();
    }
    updateHUD();
}

// HUD Update
function updateHUD() {
    document.getElementById('healthText').textContent = Math.ceil(gameState.health);
    const healthPercent = (gameState.health / config.maxHealth) * 100;
    document.getElementById('healthBar').style.width = healthPercent + '%';
    
    document.getElementById('ammoText').textContent = `${gameState.ammo} / ${gameState.reserveAmmo}`;
    document.getElementById('enemiesText').textContent = gameState.enemies.filter(e => e.alive).length;
    document.getElementById('waveText').textContent = gameState.wave;
    document.getElementById('scoreText').textContent = gameState.score;
}

// Game Loop
let lastTime = 0;

function animate(currentTime) {
    requestAnimationFrame(animate);
    
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;
    
    if (gameState.isGameOver) return;
    
    // Update player
    updatePlayerMovement(deltaTime);
    
    // Update enemies
    gameState.enemies.forEach(enemy => enemy.update(deltaTime));
    
    // Check if wave is cleared
    const aliveEnemies = gameState.enemies.filter(e => e.alive).length;
    if (aliveEnemies === 0 && gameState.enemies.length > 0) {
        gameState.wave++;
        gameState.score += config.waveClearScore;
        gameState.enemies = [];
        updateHUD();
        
        // Spawn next wave
        setTimeout(() => {
            spawnWave();
        }, 2000);
    }
    
    // Render
    renderer.render(scene, camera);
}

// Game Functions
function startGame() {
    document.getElementById('startScreen').classList.add('hidden');
    gameState.isGameOver = false;
    spawnWave();
    updateHUD();
    animate(0);
    
    // Lock pointer for mouse control
    document.body.requestPointerLock();
}

function gameOver() {
    gameState.isGameOver = true;
    document.getElementById('finalScore').textContent = gameState.score;
    document.getElementById('finalWave').textContent = gameState.wave;
    document.getElementById('gameOverScreen').classList.remove('hidden');
    document.exitPointerLock();
}

// Initialize
updateHUD();

