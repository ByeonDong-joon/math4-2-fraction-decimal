export class Enemy {
    constructor(x, y, wave, tier = 1) {
        this.x = x;
        this.y = y;
        this.tier = tier;
        this.pathIndex = 0;
        this.reachedEnd = false;

        // Tier-based scaling
        this.radius = 20 + (tier * 5);
        this.maxHp = 10 + (wave * 5) + (tier * 15); // Increased tier scaling
        this.hp = this.maxHp;
        this.baseSpeed = (0.025 + (wave * 0.0025)) * (1 + tier * 0.1);
        this.speed = this.baseSpeed;
        this.reward = 0; // No money from kills
        this.scoreReward = 10 * tier; // Score based on tier

        // Status
        this.slowTimer = 0;

        // Animation
        this.wobbleTime = 0;
    }

    update(deltaTime, path) {
        if (this.reachedEnd) return;

        // Handle Slow
        if (this.slowTimer > 0) {
            this.slowTimer -= deltaTime;
            this.speed = this.baseSpeed * 0.5; // 50% slow
        } else {
            this.speed = this.baseSpeed;
        }

        // Animation
        this.wobbleTime += deltaTime * 0.01;

        const target = path[this.pathIndex + 1];
        if (!target) {
            this.reachedEnd = true;
            return;
        }

        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 10) {
            this.pathIndex++;
            if (this.pathIndex >= path.length - 1) {
                this.reachedEnd = true;
            }
        } else {
            const moveDist = this.speed * deltaTime;
            this.x += (dx / dist) * moveDist;
            this.y += (dy / dist) * moveDist;
        }
    }

    draw(ctx, img) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Wobble Animation
        const wobble = Math.sin(this.wobbleTime) * 0.2; // +/- 0.2 radians
        ctx.rotate(wobble);

        // Tier Color Filter (Hue Rotate)
        if (this.tier === 2) {
            ctx.filter = 'hue-rotate(200deg)'; // Blue-ish
        } else if (this.tier === 3) {
            ctx.filter = 'hue-rotate(280deg) brightness(0.8)'; // Purple/Dark
        } else if (this.tier === 4) {
            ctx.filter = 'hue-rotate(90deg) brightness(0.6) saturate(200%)'; // Green/Dark/Intense
        }

        if (img && img.complete && img.naturalWidth !== 0) {
            ctx.drawImage(img, -this.radius, -this.radius, this.radius * 2, this.radius * 2);
        } else {
            ctx.fillStyle = '#ff6b6b';
            ctx.beginPath();
            ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore(); // Restore context (remove rotation/filter)

        // Ice Spikes (if slowed)
        if (this.slowTimer > 0) {
            ctx.fillStyle = 'rgba(0, 255, 255, 0.6)';
            for (let i = 0; i < 5; i++) {
                const angle = (Math.PI * 2 / 5) * i + this.wobbleTime;
                const sx = this.x + Math.cos(angle) * this.radius;
                const sy = this.y + Math.sin(angle) * this.radius;
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(sx + Math.cos(angle) * 10, sy + Math.sin(angle) * 10);
                ctx.lineTo(sx + Math.cos(angle + 0.5) * 5, sy + Math.sin(angle + 0.5) * 5);
                ctx.fill();
            }
        }

        // HP Bar
        const hpPct = this.hp / this.maxHp;
        ctx.fillStyle = 'red';
        ctx.fillRect(this.x - 20, this.y - this.radius - 10, 40, 6);
        ctx.fillStyle = '#00ff00';
        ctx.fillRect(this.x - 20, this.y - this.radius - 10, 40 * hpPct, 6);
    }

    takeDamage(amount) {
        this.hp -= amount;
    }

    applySlow(duration) {
        this.slowTimer = duration;
    }
}

export class Tower {
    constructor(x, y, type, assets) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.radius = 40;
        this.range = 250;
        this.cooldown = 0;
        this.fireRate = 1000;
        this.assets = assets;

        if (type === 'basic') {
            this.img = assets.tower_basic;
            this.damage = 5;
        } else if (type === 'ice') {
            this.img = assets.tower_ice;
            this.damage = 2.5;
            this.fireRate = 800;
        } else if (type === 'bomb') {
            this.img = assets.tower_bomb;
            this.damage = 15;
            this.fireRate = 2000;
        }
    }

    update(deltaTime, enemies, projectiles) {
        if (this.cooldown > 0) this.cooldown -= deltaTime;

        if (this.cooldown <= 0) {
            const target = enemies.find(e => Math.hypot(e.x - this.x, e.y - this.y) <= this.range);
            if (target) {
                this.shoot(target, projectiles);
                this.cooldown = this.fireRate;
            }
        }
    }

    shoot(target, projectiles) {
        projectiles.push(new Projectile(this.x, this.y, target, this.damage, this.type));
    }

    draw(ctx) {
        if (this.img && this.img.complete && this.img.naturalWidth !== 0) {
            ctx.drawImage(this.img, this.x - 40, this.y - 40, 80, 80);
        } else {
            ctx.fillStyle = 'gray';
            ctx.fillRect(this.x - 30, this.y - 30, 60, 60);
        }
    }
}

export class Projectile {
    constructor(x, y, target, damage, type) {
        this.x = x;
        this.y = y;
        this.target = target;
        this.targetX = target.x;
        this.targetY = target.y;
        this.damage = damage;
        this.type = type;
        this.speed = 0.8;
        this.radius = 8;
        this.active = true;
    }

    update(deltaTime) {
        if (this.target && this.target.hp > 0) {
            this.targetX = this.target.x;
            this.targetY = this.target.y;
        }

        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.hypot(dx, dy);

        const moveDist = this.speed * deltaTime;
        if (dist < moveDist) {
            this.x = this.targetX;
            this.y = this.targetY;
        } else {
            this.x += (dx / dist) * moveDist;
            this.y += (dy / dist) * moveDist;
        }
    }

    draw(ctx) {
        ctx.beginPath();
        if (this.type === 'basic') {
            ctx.fillStyle = '#333';
            ctx.arc(this.x, this.y, 5, 0, Math.PI * 2);
        } else if (this.type === 'ice') {
            ctx.fillStyle = '#a8e6cf';
            ctx.arc(this.x, this.y, 8, 0, Math.PI * 2);
        } else if (this.type === 'bomb') {
            ctx.fillStyle = 'black';
            ctx.arc(this.x, this.y, 10, 0, Math.PI * 2);
        }
        ctx.fill();
    }
}
