const arena = document.querySelector('#arena');
const context = arena.getContext('2d');

// Cada rectángulo forma una parte del personaje.
function drawBlock(color, x, y, width, height) {
  context.fillStyle = color;
  context.fillRect(x, y, width, height);
}

const skin = '#a86e4c';
const hair = '#171719';
const shirt = '#69c9f3';
const trousers = '#5553a5';

// Piernas y botas
drawBlock(trousers, 288, 228, 30, 65);
drawBlock(trousers, 322, 228, 30, 65);
drawBlock('#343c6c', 284, 288, 34, 15);
drawBlock('#343c6c', 322, 288, 34, 15);

// Brazos y camiseta
drawBlock(skin, 260, 182, 25, 52);
drawBlock(skin, 355, 182, 25, 52);
drawBlock(shirt, 285, 174, 70, 60);
drawBlock(shirt, 258, 174, 27, 24);
drawBlock(shirt, 355, 174, 27, 24);
drawBlock('#399ccf', 285, 223, 70, 11);
drawBlock('#d5f3ff', 310, 187, 20, 6);

// Cabeza, pelo y ojos
drawBlock(skin, 287, 107, 66, 65);
drawBlock(hair, 282, 99, 76, 19);
drawBlock(hair, 282, 113, 12, 24);
drawBlock(hair, 294, 113, 22, 10);
drawBlock(hair, 343, 113, 15, 17);
drawBlock('#111111', 300, 137, 8, 10);
drawBlock('#111111', 332, 137, 8, 10);
drawBlock('#76472f', 312, 158, 16, 5);
