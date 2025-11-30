import { Enemy, Tower, Projectile } from './entities.js';
import { QuizSystem } from './quiz.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.width = canvas.width;
        this.height = canvas.height;

        this.lastTime = 0;
        this.isRunning = true;
        this.isPaused = false;

        // Game State
        this.money = 100; // Starting money
        this.score = 0;
        this.lives = 10;
        this.wave = 1;
        this.enemies = [];
        this.towers = [];
        this.projectiles = [];
        this.explosions = [];

        // Grid System
        this.tileSize = 60;
        this.cols = this.width / this.tileSize; // 20 cols
        this.rows = this.height / this.tileSize; // 14 rows

        // Castle at Bottom Center: tile (10, 12) - moved up one tile for full visibility
        this.castle = {
            x: 10 * this.tileSize + this.tileSize / 2,
            y: 12 * this.tileSize + this.tileSize / 2,
            radius: 50
        };

        // Tile-Based Paths (3 Directions, Only H/V Movement)
        this.paths = {
            left: this.generateTilePath([
                [0, 3], [6, 3], [6, 8], [10, 8], [10, 12]
            ]),
            center: this.generateTilePath([
                [10, 0], [10, 12]
            ]),
            right: this.generateTilePath([
                [19, 3], [13, 3], [13, 8], [10, 8], [10, 12]
            ])
        };

        // Assets
        this.assets = {};
        this.loadAssets();

        // Systems
        this.quizSystem = new QuizSystem(this);
        this.quizSystem.startQuiz();

        // Input
        this.selectedTowerType = null;
        this.setupInputs();

        // Spawning
        this.waveTimer = 0;
        this.waveDuration = 40000; // 40 seconds per wave
        this.spawnTimer = 0;

        // Message Display System
        this.message = null;
        this.messageTimer = 0;
    }

    start() {
        requestAnimationFrame(this.loop.bind(this));
        this.updateHUD();
    }

    // Helper to generate tile-based path from tile coordinates
    generateTilePath(tiles) {
        const points = [];
        for (const [col, row] of tiles) {
            points.push({
                x: col * this.tileSize + this.tileSize / 2,
                y: row * this.tileSize + this.tileSize / 2
            });
        }
        return points;
    }

    loadAssets() {
        const load = (src, removeWhite = false) => {
            const img = new Image();
            img.src = src;
            if (removeWhite) {
                const processed = new Image();
                img.onload = () => {
                    const c = document.createElement('canvas');
                    c.width = img.width;
                    c.height = img.height;
                    const ctx = c.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    const imageData = ctx.getImageData(0, 0, c.width, c.height);
                    const data = imageData.data;
                    for (let i = 0; i < data.length; i += 4) {
                        const r = data[i];
                        const g = data[i + 1];
                        const b = data[i + 2];
                        if ((r > 240 && g > 240 && b > 240) || (r > 240 && g < 50 && b > 240)) {
                            data[i + 3] = 0;
                        }
                    }
                    ctx.putImageData(imageData, 0, 0);
                    processed.src = c.toDataURL();
                };
                return processed;
            }
            return img;
        };
        this.assets.grass = load('assets/grass.png');
        this.assets.enemy = load('assets/enemy.png', true);
        this.assets.tower_basic = load('assets/tower_basic.png', true);
        this.assets.tower_ice = load('assets/tower_ice.png', true);
        this.assets.tower_bomb = load('assets/tower_bomb.png', true);
    }

    setupInputs() {
        window.selectTower = (type) => {
            this.selectedTowerType = type;
            document.querySelectorAll('.tower-btn').forEach(btn => btn.classList.remove('selected'));
            if (type) {
                const btn = document.querySelector(`.tower-btn[data-type="${type}"]`);
                if (btn) btn.classList.add('selected');
            }
        };

        this.canvas.addEventListener('click', (e) => {
            if (!this.selectedTowerType) return;

            const rect = this.canvas.getBoundingClientRect();
            const scaleX = this.canvas.width / rect.width;
            const scaleY = this.canvas.height / rect.height;

            const mouseX = (e.clientX - rect.left) * scaleX;
            const mouseY = (e.clientY - rect.top) * scaleY;

            const col = Math.floor(mouseX / this.tileSize);
            const row = Math.floor(mouseY / this.tileSize);
            const x = col * this.tileSize + this.tileSize / 2;
            const y = row * this.tileSize + this.tileSize / 2;

            this.tryPlaceTower(x, y);
        });
    }

    tryPlaceTower(x, y) {
        const cost = this.getTowerCost(this.selectedTowerType);
        if (this.money >= cost) {
            // Check if position is occupied by another tower
            const occupied = this.towers.some(t => t.x === x && t.y === y);

            // Check if position is on the path (block building on paths)
            const onPath = this.isOnPath(x, y);

            if (!occupied && !onPath) {
                this.money -= cost;
                this.towers.push(new Tower(x, y, this.selectedTowerType, this.assets));
                this.updateHUD();
                this.selectedTowerType = null;
                window.selectTower(null);
            } else if (onPath) {
                this.showMessage("길 위에는 지을 수 없습니다");
            }
        } else {
            this.showMessage("돈이 부족합니다");
        }
    }

    isOnPath(x, y) {
        // Check if the given point (center of tile) is on any of the path segments
        // We check against the path lines with a small tolerance (radius of tile approx)
        // Actually, since we snap to grid, we just need to check if the tile center lies on the segment

        const tolerance = 5; // Small tolerance for float comparison

        for (const pathKey in this.paths) {
            const path = this.paths[pathKey];
            for (let i = 0; i < path.length - 1; i++) {
                const p1 = path[i];
                const p2 = path[i + 1];

                if (this.isPointOnSegment(x, y, p1.x, p1.y, p2.x, p2.y, tolerance)) {
                    return true;
                }
            }
        }
        return false;
    }

    isPointOnSegment(px, py, ax, ay, bx, by, tolerance) {
        // Check if point P(px, py) is on segment AB
        // Since paths are horizontal or vertical, we can simplify

        // Check bounding box first
        if (px < Math.min(ax, bx) - tolerance || px > Math.max(ax, bx) + tolerance ||
            py < Math.min(ay, by) - tolerance || py > Math.max(ay, by) + tolerance) {
            return false;
        }

        // If vertical segment (ax approx bx)
        if (Math.abs(ax - bx) < tolerance) {
            return Math.abs(px - ax) < tolerance;
        }

        // If horizontal segment (ay approx by)
        if (Math.abs(ay - by) < tolerance) {
            return Math.abs(py - ay) < tolerance;
        }

        return false;
    }

    getTowerCost(type) {
        switch (type) {
            case 'basic': return 50;
            case 'ice': return 100;
            case 'bomb': return 150;
            default: return 9999;
        }
    }

    showMessage(text) {
        this.message = text;
        this.messageTimer = 2000; // Display for 2 seconds
    }

    loop(timestamp) {
        const deltaTime = timestamp - this.lastTime;
        this.lastTime = timestamp;

        if (!this.isPaused) {
            this.update(deltaTime);
        }
        this.draw();

        requestAnimationFrame(this.loop.bind(this));
    }

    update(deltaTime) {
        // Update message timer
        if (this.messageTimer > 0) {
            this.messageTimer -= deltaTime;
            if (this.messageTimer <= 0) {
                this.message = null;
            }
        }

        // Wave Timer
        this.waveTimer += deltaTime;
        if (this.waveTimer >= this.waveDuration) {
            this.wave++;
            this.waveTimer = 0;
            this.updateHUD();
            this.showMessage(`Wave ${this.wave} 시작!`);
        }

        this.spawnTimer += deltaTime;
        // Spawn interval decreases slightly with waves, but capped
        const currentInterval = Math.max(500, 2000 - (this.wave * 100));

        if (this.spawnTimer > currentInterval) {
            this.spawnEnemy();
            this.spawnTimer = 0;
        }

        this.enemies.forEach(e => e.update(deltaTime, e.path));
        this.towers.forEach(t => t.update(deltaTime, this.enemies, this.projectiles));
        this.projectiles.forEach(p => p.update(deltaTime));

        for (let i = this.explosions.length - 1; i >= 0; i--) {
            this.explosions[i].life -= deltaTime;
            if (this.explosions[i].life <= 0) {
                this.explosions.splice(i, 1);
            }
        }

        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const p = this.projectiles[i];
            if (p.active === false) {
                this.projectiles.splice(i, 1);
                continue;
            }
            for (const e of this.enemies) {
                if (Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.radius) {
                    if (p.type === 'bomb') {
                        this.enemies.forEach(enemy => {
                            if (Math.hypot(enemy.x - p.x, enemy.y - p.y) < 150) {
                                enemy.takeDamage(p.damage);
                            }
                        });
                        this.explosions.push({ x: p.x, y: p.y, life: 300, maxLife: 300, radius: 150 });
                    } else {
                        e.takeDamage(p.damage);
                        if (p.type === 'ice') {
                            e.applySlow(1000);
                        }
                    }

                    p.active = false;
                    this.projectiles.splice(i, 1);
                    break;
                }
            }
        }

        for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (e.reachedEnd) {
                this.lives--;
                this.enemies.splice(i, 1);
                this.updateHUD();
                if (this.lives <= 0) this.gameOver();
            } else if (e.hp <= 0) {
                this.score += e.scoreReward; // Add Score
                this.enemies.splice(i, 1);
                this.updateHUD();
            }
        }
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        if (this.assets.grass) {
            const pattern = this.ctx.createPattern(this.assets.grass, 'repeat');
            this.ctx.fillStyle = pattern;
            this.ctx.fillRect(0, 0, this.width, this.height);
        } else {
            this.ctx.fillStyle = '#e2f0cb';
            this.ctx.fillRect(0, 0, this.width, this.height);
        }

        this.ctx.strokeStyle = 'rgba(0,0,0,0.05)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        for (let x = 0; x <= this.width; x += this.tileSize) {
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
        }
        for (let y = 0; y <= this.height; y += this.tileSize) {
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
        }
        this.ctx.stroke();

        // Draw Curved Paths
        this.ctx.strokeStyle = '#e6c2a1';
        this.ctx.lineWidth = 60;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.beginPath();
        Object.values(this.paths).forEach(path => {
            this.ctx.moveTo(path[0].x, path[0].y);
            for (let i = 1; i < path.length; i++) {
                this.ctx.lineTo(path[i].x, path[i].y);
            }
        });
        this.ctx.stroke();

        // Draw Realistic Castle (Canvas Drawing)
        this.ctx.save();
        this.ctx.translate(this.castle.x, this.castle.y);

        // Shadow
        this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
        this.ctx.beginPath();
        this.ctx.ellipse(0, 40, 90, 40, 0, 0, Math.PI * 2);
        this.ctx.fill();

        // Main Keep
        this.ctx.fillStyle = '#95a5a6'; // Stone gray
        this.ctx.fillRect(-60, -40, 120, 80);

        // Towers
        const drawTower = (tx, ty) => {
            this.ctx.fillStyle = '#7f8c8d';
            this.ctx.fillRect(tx - 20, ty - 60, 40, 100);
            // Roof
            this.ctx.fillStyle = '#3498db'; // Blue roof
            this.ctx.beginPath();
            this.ctx.moveTo(tx - 25, ty - 60);
            this.ctx.lineTo(tx + 25, ty - 60);
            this.ctx.lineTo(tx, ty - 100);
            this.ctx.fill();
            // Flag
            this.ctx.strokeStyle = '#e74c3c';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(tx, ty - 100);
            this.ctx.lineTo(tx, ty - 120);
            this.ctx.stroke();
            this.ctx.fillStyle = '#e74c3c';
            this.ctx.beginPath();
            this.ctx.moveTo(tx, ty - 120);
            this.ctx.lineTo(tx + 15, ty - 115);
            this.ctx.lineTo(tx, ty - 110);
            this.ctx.fill();
        };

        drawTower(-60, 0);
        drawTower(60, 0);
        drawTower(0, -20); // Central tower

        // Gate
        this.ctx.fillStyle = '#5d4037'; // Wood
        this.ctx.beginPath();
        this.ctx.arc(0, 40, 30, Math.PI, 0);
        this.ctx.fill();

        this.ctx.restore();

        this.towers.forEach(t => t.draw(this.ctx));
        this.enemies.forEach(e => e.draw(this.ctx, this.assets.enemy));
        this.projectiles.forEach(p => p.draw(this.ctx));

        this.explosions.forEach(exp => {
            const alpha = exp.life / exp.maxLife;
            this.ctx.fillStyle = `rgba(255, 100, 0, ${alpha})`;
            this.ctx.beginPath();
            this.ctx.arc(exp.x, exp.y, exp.radius, 0, Math.PI * 2);
            this.ctx.fill();
        });

        // Draw message display (top-right)
        if (this.message) {
            const alpha = Math.min(1, this.messageTimer / 500); // Fade in/out
            this.ctx.save();
            this.ctx.globalAlpha = alpha;
            this.ctx.fillStyle = 'rgba(255, 100, 100, 0.95)';
            this.ctx.strokeStyle = 'rgba(200, 0, 0, 0.8)';
            this.ctx.lineWidth = 3;
            this.ctx.font = 'bold 24px "Nunito", sans-serif';
            const textWidth = this.ctx.measureText(this.message).width;
            const x = this.width - textWidth - 30;
            const y = 20;
            this.ctx.fillRect(x - 15, y - 5, textWidth + 30, 40);
            this.ctx.strokeRect(x - 15, y - 5, textWidth + 30, 40);
            this.ctx.fillStyle = 'white';
            this.ctx.fillText(this.message, x, y + 22);
            this.ctx.restore();
        }
    }

    spawnEnemy() {
        // Wave Logic Configuration
        let activePaths = [];
        let tier = 1;

        // Determine active paths and tier based on wave
        if (this.wave === 1) {
            activePaths = ['center'];
        } else if (this.wave === 2) {
            activePaths = ['left', 'right'];
        } else if (this.wave === 3) {
            activePaths = ['left', 'center', 'right'];
        } else if (this.wave === 4) {
            // 3 directions, 1 direction has stronger enemies (tier 2)
            activePaths = ['left', 'center', 'right'];
            if (Math.random() < 0.33) tier = 2; // Roughly 1/3 chance for stronger enemy
        } else if (this.wave === 5) {
            // 2 directions have stronger enemies
            activePaths = ['left', 'center', 'right'];
            if (Math.random() < 0.66) tier = 2;
        } else if (this.wave === 6) {
            // 3 directions have stronger enemies
            activePaths = ['left', 'center', 'right'];
            tier = 2;
        } else if (this.wave === 7) {
            // 1 direction has even stronger enemies (tier 3)
            activePaths = ['left', 'center', 'right'];
            if (Math.random() < 0.33) tier = 3;
            else tier = 2;
        } else if (this.wave >= 8) {
            // Increasing difficulty
            activePaths = ['left', 'center', 'right'];
            const roll = Math.random();
            if (this.wave >= 9 && roll < 0.4) tier = 4; // Very hard
            else if (roll < 0.5) tier = 3;
            else tier = 2;
        }

        const pathKey = activePaths[Math.floor(Math.random() * activePaths.length)];
        const path = this.paths[pathKey];

        // Ensure specific logic for "1 direction has stronger" works by overriding tier based on path if needed
        // But random selection is simpler and fits the "spawn" model. 
        // To strictly enforce "Wave 4: 1 direction has stronger", we'd need to track which path is "strong" for this wave.
        // For now, probabilistic approach is good enough for "spawnEnemy" which is called repeatedly.
        // Let's refine:

        // Refined Logic per spawn call
        if (this.wave === 4) {
            // Force 'center' to be the strong path for consistency in this wave? 
            // Or just random. User said "1 direction...". Let's pick 'center' as the strong one for Wave 4.
            if (pathKey === 'center') tier = 2; else tier = 1;
        } else if (this.wave === 5) {
            // 'left' and 'right' strong
            if (pathKey !== 'center') tier = 2; else tier = 1;
        } else if (this.wave === 7) {
            // 'center' is Tier 3
            if (pathKey === 'center') tier = 3; else tier = 2;
        }

        const enemy = new Enemy(path[0].x, path[0].y, this.wave, tier);
        enemy.path = path;
        this.enemies.push(enemy);
    }

    updateHUD() {
        document.getElementById('lives').innerText = this.lives;
        document.getElementById('money').innerText = this.money;
        document.getElementById('score').innerText = this.score;
        document.getElementById('wave').innerText = this.wave;
    }

    gameOver() {
        this.isPaused = true;
        document.getElementById('final-wave').innerText = this.wave;
        document.getElementById('game-over-modal').classList.remove('hidden');
    }
}
