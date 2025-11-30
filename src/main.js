import { Game } from './game.js';

window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    // Set canvas size to match container (20x14 grid with 60px tiles)
    canvas.width = 1200;
    canvas.height = 840;

    const game = new Game(canvas);
    game.start();
});
