// main.js - Phaser 3 game
const WIDTH = 480;
const HEIGHT = 800;

const laneX = [WIDTH * 0.33, WIDTH * 0.66]; // x positions for left and right lanes

const config = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: 0x0b0b0f,
  scene: {
    preload: preload,
    create: create,
    update: update
  }
};

const game = new Phaser.Game(config);

let questionBank = [
  // مثال أسئلة طبية — قم بتعديله لاحقًا
  { q: "ما هي العلامة الأكثر شيوعًا للحمى؟", correct: "درجة حرارة مرتفعة", wrong: "شحوب العين" },
  { q: "ما العضو المسؤول عن ضخ الدم؟", correct: "القلب", wrong: "الكبد" },
  { q: "أي من التالي مضاد حيوي؟", correct: "أموكسيسيلين", wrong: "باراسيتامول" },
  { q: "أين يقع الرئتان؟", correct: "الصدر", wrong: "البطن" },
  { q: "ما تسمى عملية قياس ضغط الدم؟", correct: "قياس الضغط", wrong: "التخطيط الكهربائي" }
];

let currentQuestion = null;
let correctSide = null; // "left" or "right"
let answerGroup = null;

let score = 0;
let scoreText;
let questionText;
let player;
let laneIndex = 0; // 0=left,1=right
let canAnswer = false;
let spawnSpeed = 200; // pixels per second for answer blocks
let gameOver = false;

function preload() {
  // nothing to load (we use graphics & text)
}

function create() {
  // Top background for question
  this.add.rectangle(WIDTH/2, 46, WIDTH-32, 80, 0x16202a).setStrokeStyle(2, 0x2e7bb4, 1);

  // Question text (Arabic, RTL)
  questionText = this.add.text(WIDTH/2, 46, "تحميل السؤال...", {
    font: '18px Arial',
    color: '#ffffff',
    align: 'center',
    wordWrap: { width: WIDTH - 60 }
  }).setOrigin(0.5);

  // Score display
  scoreText = this.add.text(16, 16, 'النتيجة: 0', { font: '18px Arial', color: '#ffffff' }).setOrigin(0, 0);

  // Ground line and lanes
  const laneY = HEIGHT - 140;
  this.add.line(WIDTH/2, laneY, 0, 0, WIDTH, 0, 0x333333).setLineWidth(4);
  // lane markers
  this.add.line(WIDTH/2, laneY-120, WIDTH/2, -200, WIDTH/2, 200, 0x111111);

  // Player (circle)
  player = this.add.circle(laneX[laneIndex], laneY - 40, 20, 0x66ccff);
  player.setDepth(2);

  // Instruction small text
  this.add.text(WIDTH/2, HEIGHT - 60, 'استخدم ← و → أو انقر لتغيير المسار', { font: '14px Arial', color: '#cfeaff' }).setOrigin(0.5);

  // input: keyboard
  this.input.keyboard.on('keydown-LEFT', () => switchLane(this, 0));
  this.input.keyboard.on('keydown-RIGHT', () => switchLane(this, 1));

  // input: touch/click - left half / right half
  this.input.on('pointerdown', (pointer) => {
    if (pointer.x < WIDTH/2) switchLane(this, 0);
    else switchLane(this, 1);
  });

  // group for answers
  answerGroup = this.physics.add.group();

  // spawn first question
  spawnQuestion(this);

  // set collider (when block overlaps player's y)
  this.physics.add.overlap(player, answerGroup, (p, block) => {
    if (!canAnswer || gameOver) return;
    canAnswer = false; // prevent double detection
    let chosenSide = block.getData('side'); // "left" or "right"
    if (chosenSide === correctSide) {
      // correct
      score += 10;
      scoreText.setText('النتيجة: ' + score);
      // small visual
      this.tweens.add({
        targets: player,
        scaleX: 1.2, scaleY: 1.2,
        yoyo: true,
        duration: 150
      });
      // destroy all current answer blocks and load next question
      answerGroup.clear(true, true);
      this.time.delayedCall(300, () => spawnQuestion(this));
    } else {
      // wrong -> game over
      endGame(this);
    }
  });
}

function update(time, delta) {
  if (gameOver) return;
  // move answers downwards
  Phaser.Actions.IncY(answerGroup.getChildren(), spawnSpeed * (delta/1000));
  // remove blocks that went past bottom (player missed)
  answerGroup.getChildren().forEach(block => {
    if (block.y > HEIGHT + 100) {
      block.destroy();
      // If player missed (no collision) treat as wrong (only if this was the active question)
      if (canAnswer) {
        canAnswer = false;
        endGame(this);
      }
    }
  });

  // smooth player x to lane
  const targetX = laneX[laneIndex];
  player.x = Phaser.Math.Interpolation.Linear([player.x, targetX], 0.25);
}

function switchLane(scene, targetLane) {
  if (gameOver) return;
  laneIndex = targetLane;
  // small sound/animation could be added
}

function spawnQuestion(scene) {
  // pick random question
  if (questionBank.length === 0) {
    // no questions left -> win
    endGame(scene, true);
    return;
  }

  const idx = Phaser.Math.Between(0, questionBank.length - 1);
  currentQuestion = questionBank[idx];

  // display question
  questionText.setText(currentQuestion.q);

  // decide randomly which side will have correct answer
  if (Math.random() > 0.5) {
    correctSide = "left";
  } else {
    correctSide = "right";
  }

  // spawn answer blocks at top (y = -80)
  const startY = -80;
  const leftText = (correctSide === "left") ? currentQuestion.correct : currentQuestion.wrong;
  const rightText = (correctSide === "right") ? currentQuestion.correct : currentQuestion.wrong;

  spawnAnswerBlock(scene, laneX[0], startY, leftText, "left");
  spawnAnswerBlock(scene, laneX[1], startY, rightText, "right");

  canAnswer = true;
}

function spawnAnswerBlock(scene, x, y, text, side) {
  // use container with rectangle + text
  const width = 170;
  const height = 70;
  const graphics = scene.add.graphics();
  const rectColor = (side === correctSide) ? 0x2ecc71 : 0xe74c3c; // green/red
  graphics.fillStyle(rectColor, 1);
  graphics.fillRoundedRect(-width/2, -height/2, width, height, 12);

  const rt = scene.add.renderTexture(0,0,width, height); // to convert graphics to texture
  rt.draw(graphics, width/2, height/2);
  graphics.destroy();

  const img = scene.add.image(x, y, rt.texture.key);
  img.setDisplaySize(width, height);

  const txt = scene.add.text(0, -8, wrapText(text, 18), {
    font: '16px Arial',
    color: '#ffffff',
    align: 'center',
    wordWrap: { width: width - 20 }
  }).setOrigin(0.5);

  const container = scene.add.container(x, y, [img, txt]);
  scene.physics.world.enable(container);
  container.body.setSize(width, height);
  container.setData('side', side);

  answerGroup.add(container);
}

function wrapText(str, maxChars) {
  // a simple wrapper for Arabic words (not perfect but okay for short answers)
  if (str.length <= maxChars) return str;
  let out = '';
  for (let i = 0; i < str.length; i += maxChars) {
    out += str.substr(i, maxChars) + '\n';
  }
  return out;
}

function endGame(scene, win=false) {
  gameOver = true;
  canAnswer = false;
  // clear answers
  answerGroup.clear(true, true);

  const msg = win ? "انتهت الأسئلة — لقد فزت!" : "انتهت اللعبة";
  const overlay = scene.add.rectangle(WIDTH/2, HEIGHT/2, WIDTH-40, 220, 0x000000, 0.75);
  const title = scene.add.text(WIDTH/2, HEIGHT/2 - 40, msg, { font: '24px Arial', color: '#ffffff' }).setOrigin(0.5);
  const detail = scene.add.text(WIDTH/2, HEIGHT/2 + 0, `النتيجة النهائية: ${score}`, { font: '20px Arial', color: '#ffffff' }).setOrigin(0.5);

  const restartBtn = scene.add.text(WIDTH/2, HEIGHT/2 + 60, 'إعادة التشغيل', { font: '18px Arial', color: '#00bbff', backgroundColor: '#072434' }).setOrigin(0.5).setPadding(10);
  restartBtn.setInteractive({ useHandCursor: true });
  restartBtn.on('pointerdown', () => {
    // reset
    overlay.destroy(); title.destroy(); detail.destroy(); restartBtn.destroy();
    score = 0; scoreText.setText('النتيجة: 0');
    gameOver = false;
    canAnswer = false;
    laneIndex = 0;
    spawnQuestion(scene);
  });
}
