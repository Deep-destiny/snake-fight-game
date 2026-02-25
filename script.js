//Two Snake Battle — single HTML file
(function(){
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const scoreAEl = document.getElementById('scoreA');
  const scoreBEl = document.getElementById('scoreB');
  const btnReset = document.getElementById('btnReset');
  const btnPause = document.getElementById('btnPause');
  const faster = document.getElementById('faster');
  const slower = document.getElementById('slower');
  const speedVal = document.getElementById('speedVal');

  // grid config
  const COLS = 20; // change for difficulty
  const ROWS = 20;
  let cellSize = Math.min(canvas.width / COLS, canvas.height / ROWS);

  // game state
  let speed = 120; // ms per step
  let running = true;
  let tickTimer = null;

  const colors = {
    bg:'#06121a',
    grid:'#072031',
    snakeA:'#ff8f6b',
    snakeB:'#6be2ff',
    apple:'#ffd86b'
  };

  function makeEmptyBoard(){
    const b = [];
    for(let r=0;r<ROWS;r++){
      b[r] = Array(COLS).fill(null);
    }
    return b;
  }

  // snakes
  function createSnakeA(){
    const start = Math.floor(ROWS/2);
    return {
      body: [ [start,4],[start,3],[start,2] ],
      dir: [0,1], // rowDelta,colDelta -> moving right
      nextDir: [0,1],
      color: colors.snakeA,
      score:0
    };
  }
  function createSnakeB(){
    const start = Math.floor(ROWS/2);
    return {
      body: [ [start,COLS-5],[start,COLS-6],[start,COLS-7] ],
      dir: [0,-1], // moving left
      nextDir: [0,-1],
      color: colors.snakeB,
      score:0
    };
  }

  let snakeA = createSnakeA();
  let snakeB = createSnakeB();
  let apple = placeApple();

  function placeApple(){
    // choose random position not occupied by either snake
    while(true){
      const r = Math.floor(Math.random()*ROWS);
      const c = Math.floor(Math.random()*COLS);
      if(!isCellOccupied(r,c)) return {r,c};
    }
  }

  function isCellOccupied(r,c){
    return occupies(snakeA,r,c) || occupies(snakeB,r,c);
  }
  function occupies(snake,r,c){
    for(const p of snake.body) if(p[0]===r && p[1]===c) return true; return false;
  }

  function resetSnakes(){ snakeA = createSnakeA(); snakeB = createSnakeB(); }

  // input handling
  const keyMap = {};
  window.addEventListener('keydown', (e)=>{
    keyMap[e.key] = true;
    if(e.key === ' '){ togglePause(); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e)=>{ keyMap[e.key] = false; });

  function processInput(){
    // Player A: WASD
    if(keyMap['w']||keyMap['W']) setDir(snakeA, -1,0);
    if(keyMap['s']||keyMap['S']) setDir(snakeA, 1,0);
    if(keyMap['a']||keyMap['A']) setDir(snakeA, 0,-1);
    if(keyMap['d']||keyMap['D']) setDir(snakeA, 0,1);
    // Player B: Arrows
    if(keyMap['ArrowUp']) setDir(snakeB, -1,0);
    if(keyMap['ArrowDown']) setDir(snakeB, 1,0);
    if(keyMap['ArrowLeft']) setDir(snakeB, 0,-1);
    if(keyMap['ArrowRight']) setDir(snakeB, 0,1);
  }

  function setDir(snake, dr, dc){
    // prevent reversing directly onto itself
    const [cr,cc] = snake.dir;
    if(cr === -dr && cc === -dc) return; // ignore reverse
    snake.nextDir = [dr,dc];
  }

  // game tick
  function step(){
    processInput();
    // update directions
    snakeA.dir = snakeA.nextDir.slice();
    snakeB.dir = snakeB.nextDir.slice();

    // compute next head positions (wrapped)
    const headA = snakeA.body[0];
    const headB = snakeB.body[0];
    const nextA = wrapPos(headA[0]+snakeA.dir[0], headA[1]+snakeA.dir[1]);
    const nextB = wrapPos(headB[0]+snakeB.dir[0], headB[1]+snakeB.dir[1]);

    // head-on collision (both move into same cell)
    const bothHeadToSame = nextA.r === nextB.r && nextA.c === nextB.c;
    if(bothHeadToSame){
      // both die / respawn, apple relocates
      resetSingleSnake(snakeA);
      resetSingleSnake(snakeB);
      apple = placeApple();
      return; // skip growth
    }

    // move snakes: add new head
    snakeA.body.unshift([nextA.r,nextA.c]);
    snakeB.body.unshift([nextB.r,nextB.c]);

    // check apple collisions (if both reach apple simultaneously, both eat? we'll give both growth and both get point)
    const aAte = nextA.r === apple.r && nextA.c === apple.c;
    const bAte = nextB.r === apple.r && nextB.c === apple.c;
    if(aAte && bAte){
      // both eat
      snakeA.score++; snakeB.score++;
      scoreAEl.textContent = snakeA.score;
      scoreBEl.textContent = snakeB.score;
      // both keep their new head (grow by 1), apple moves
      apple = placeApple();
    } else if(aAte){
      snakeA.score++; scoreAEl.textContent = snakeA.score;
      // A grows (don't remove tail)
      apple = placeApple();
    } else if(bAte){
      snakeB.score++; scoreBEl.textContent = snakeB.score;
      apple = placeApple();
    } else {
      // normal move: remove tails
      snakeA.body.pop();
      snakeB.body.pop();
    }

    // collision checks: head hitting own body or other snake body
    if(checkCollisionWithBodies(snakeA, snakeB)){
      resetSingleSnake(snakeA);
    }
    if(checkCollisionWithBodies(snakeB, snakeA)){
      resetSingleSnake(snakeB);
    }
  }

  function checkCollisionWithBodies(subject, other){
    const head = subject.body[0];
    // check against own body starting from index 1
    for(let i=1;i<subject.body.length;i++){ if(subject.body[i][0]===head[0] && subject.body[i][1]===head[1]) return true; }
    // check against other snake's body (including head)
    for(let i=0;i<other.body.length;i++){ if(other.body[i][0]===head[0] && other.body[i][1]===head[1]) return true; }
    return false;
  }

  function resetSingleSnake(snake){
    // respawn at starting pos, reset length to 3, keep score
    if(snake === snakeA) snakeA = createStartA(); else snakeB = createStartB();
  }

  function createStartA(){ return { body: [ [Math.floor(ROWS/2),4],[Math.floor(ROWS/2),3],[Math.floor(ROWS/2),2] ], dir: [0,1], nextDir:[0,1], color:colors.snakeA, score: snakeA.score } }
  function createStartB(){ return { body: [ [Math.floor(ROWS/2),COLS-5],[Math.floor(ROWS/2),COLS-6],[Math.floor(ROWS/2),COLS-7] ], dir: [0,-1], nextDir:[0,-1], color:colors.snakeB, score: snakeB.score } }

  function wrapPos(r,c){
    let rr = r, cc = c;
    if(rr < 0) rr = ROWS-1; if(rr >= ROWS) rr = 0;
    if(cc < 0) cc = COLS-1; if(cc >= COLS) cc = 0;
    return {r: rr, c: cc};
  }

  // drawing
  function draw(){
    // scale to canvas size
    ctx.fillStyle = colors.bg; ctx.fillRect(0,0,canvas.width,canvas.height);

    // grid background
    const cw = canvas.width, ch = canvas.height;
    cellSize = Math.floor(Math.min(cw/COLS, ch/ROWS));
    const offsetX = Math.floor((cw - cellSize*COLS)/2);
    const offsetY = Math.floor((ch - cellSize*ROWS)/2);

    // draw cells (subtle grid)
    ctx.fillStyle = colors.grid;
    ctx.fillRect(offsetX, offsetY, cellSize*COLS, cellSize*ROWS);

    // apple
    drawCell(apple.r, apple.c, (x,y,w,h)=>{
      ctx.beginPath();
      ctx.fillStyle = colors.apple;
      ctx.ellipse(x + w/2, y + h/2, w*0.38, h*0.38, 0, 0, Math.PI*2);
      ctx.fill();
      // little shine
      ctx.beginPath(); ctx.fillStyle = '#fff2'; ctx.ellipse(x + w*0.62, y + h*0.34, w*0.08, h*0.06, 0,0,Math.PI*2); ctx.fill();
    }, offsetX, offsetY);

    // snakes
    drawSnake(snakeA, offsetX, offsetY);
    drawSnake(snakeB, offsetX, offsetY);

    // scores & UI overlay
    // small grid lines
    ctx.strokeStyle = 'rgba(0,0,0,0.08)'; ctx.lineWidth = 1;
    for(let i=1;i<COLS;i++){ ctx.beginPath(); ctx.moveTo(offsetX + i*cellSize - 0.5, offsetY); ctx.lineTo(offsetX + i*cellSize - 0.5, offsetY + ROWS*cellSize); ctx.stroke(); }
    for(let j=1;j<ROWS;j++){ ctx.beginPath(); ctx.moveTo(offsetX, offsetY + j*cellSize - 0.5); ctx.lineTo(offsetX + COLS*cellSize, offsetY + j*cellSize - 0.5); ctx.stroke(); }
  }

  function drawSnake(snake, ox, oy){
    for(let i=snake.body.length-1;i>=0;i--){
      const [r,c] = snake.body[i];
      drawCell(r,c,(x,y,w,h)=>{
        // head brighter
        if(i===0){
          // head
          ctx.fillStyle = shadeColor(snake.color, -6);
          roundRect(ctx, x+1, y+1, w-2, h-2, 6); ctx.fill();
          // eye
          ctx.fillStyle = '#061622';
          const eyeX = x + w*0.65; const eyeY = y + h*0.32; const es = Math.max(2, Math.floor(Math.min(w,h)*0.08));
          ctx.beginPath(); ctx.ellipse(eyeX, eyeY, es, es, 0,0,Math.PI*2); ctx.fill();
        } else {
          ctx.fillStyle = snake.color; roundRect(ctx, x+2, y+2, w-4, h-4, 6); ctx.fill();
        }
      }, ox, oy);
    }
  }

  function drawCell(r,c,fn, ox=0, oy=0){
    const x = ox + c*cellSize; const y = oy + r*cellSize; const w = cellSize; const h = cellSize; fn(x,y,w,h);
  }

  function roundRect(ctx,x,y,w,h,r){ if(w<0) return; ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }

  function shadeColor(hex, percent){
    // hex like #rrggbb, percent negative darker
    const c = hex.replace('#',''); const num = parseInt(c,16); let r = (num>>16)+percent; let g = ((num>>8)&0x00FF)+percent; let b = (num&0x0000FF)+percent; r=Math.max(0,Math.min(255,r)); g=Math.max(0,Math.min(255,g)); b=Math.max(0,Math.min(255,b)); return '#'+( (1<<24) + (r<<16) + (g<<8) + b ).toString(16).slice(1);
  }

  // main loop
  function loop(){
    if(running){ step(); }
    draw();
  }

  function startTicker(){ if(tickTimer) clearInterval(tickTimer); tickTimer = setInterval(loop, speed); }
  function togglePause(){ running = !running; btnPause.textContent = running ? 'Pause' : 'Resume'; }

  // controls
  btnReset.addEventListener('click', ()=>{ snakeA.score = 0; snakeB.score = 0; scoreAEl.textContent = 0; scoreBEl.textContent = 0; resetSnakes(); apple = placeApple(); });
  btnPause.addEventListener('click', ()=>{ togglePause(); });
  faster.addEventListener('click', ()=>{ speed = Math.max(40, speed - 20); speedVal.textContent = speed; startTicker(); });
  slower.addEventListener('click', ()=>{ speed = Math.min(400, speed + 20); speedVal.textContent = speed; startTicker(); });

  // start values
  scoreAEl.textContent = snakeA.score; scoreBEl.textContent = snakeB.score; speedVal.textContent = speed;
  startTicker();
  draw();

  // expose some things for debugging
  window.__twoSnakes = { snakeA, snakeB, placeApple };
})();