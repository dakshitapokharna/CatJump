
//@input Component.ScreenTransform playerTransform
/** @type {ScreenTransform} */
var playerTransform = script.playerTransform;

// --- Background Scrolling Setup ---
//@input Asset.ObjectPrefab backgroundPrefab
/** @type {ObjectPrefab} */
var backgroundPrefab = script.backgroundPrefab;
//@input SceneObject backgroundParent
/** @type {SceneObject} */
var backgroundParent = script.backgroundParent;

//@input Component.Text heightText
/** @type {Text} */
var heightText = script.heightText;

//@input Component.ScreenTransform floorTransform
/** @type {ScreenTransform} */
var floorTransform = script.floorTransform;

global.touchSystem.touchBlocking = true;
//@input Component.ScriptComponent leaderboardRef
/** @type {ScriptComponent} */
var leaderboardRef = script.leaderboardRef;

var leaderboardSideSwitcher = leaderboardRef.getSideSwitcher();

var leaderBoardOpen = false;

//@input SceneObject scoreText
/** @type {SceneObject} */
var scoreText = script.scoreText;

//@input Component.Text finalScoreText
/** @type {Text} */
var finalScoreText = script.finalScoreText;

//@input SceneObject gameOverScreen
/** @type {SceneObject} */
var gameOverScreen = script.gameOverScreen;

// Physics
var velocityY = 0;
var gravity = -3.0;
var jumpForce = 1.8;

// Input
var targetX = 0;
var isTouching = false;
var moveSpeed = 5.0;

// Scrolling settings
var playerAnchorY = -0.1; // Keep player near this Y position on screen
var score = 0; // Track total distance scrolled

// Floor settings
var hasFloor = true; // Floor exists until it scrolls away
var gameStarted = false; // Player hasn't jumped yet

var backgroundHeight = null; // Will be calculated
var backgrounds = [];
var numBackgrounds = null; // Will be calculated

script.createEvent("TouchMoveEvent").bind(function (e) {
  if (leaderBoardOpen) {
    return;
  }

  leaderboardSideSwitcher.hide();

  isTouching = true; // Keep tracking while moving
  var touchPos = e.getTouchPosition();
  targetX = playerTransform.screenPointToParentPoint(touchPos).x;
});

// Game loop
script.createEvent("UpdateEvent").bind(function (eventData) {
  var dt = eventData.getDeltaTime();


  // Don't apply physics until game starts
  if (!gameStarted) {
    return;
  }

  // Apply gravity
  velocityY += gravity * dt;

  // Get current player position
  var playerPos = playerTransform.anchors.getCenter();

  // Move player vertically
  playerPos.y += velocityY * dt;

  // Move player horizontally toward touch
  if (isTouching) {
    var diff = targetX - playerPos.x;
    playerPos.x += diff * moveSpeed * dt;
  }

  // Screen wrap horizontally
  if (playerPos.x > 1.0) playerPos.x = -1.0;
  if (playerPos.x < -1.0) playerPos.x = 1.0;

  // KEY MECHANIC: If player rises above anchor, scroll world down instead
  if (playerPos.y > playerAnchorY) {
    var scrollAmount = playerPos.y - playerAnchorY;
    // Scroll backgrounds
    scrollBackgrounds(scrollAmount);
    // Push all platforms down (via PlatformManager)
    scrollWorld(scrollAmount);
    // Keep player at the anchor position
    playerPos.y = playerAnchorY;
    // Add to score
    score += scrollAmount;
    heightText.text = Math.floor(score * 10) + " M";
  }

  // Update player position
  playerTransform.anchors.setCenter(playerPos);

  // Check collision with floor (if it still exists)
  if (hasFloor && velocityY < 0) {
    checkFloorCollision(playerPos);
  }

  // Check collision with platforms (only when falling)
  if (velocityY < 0 && global.platformManager) {
    var playerSize = playerTransform.anchors.getSize();
    if (global.platformManager.checkCollision(playerPos, playerSize)) {
      velocityY = jumpForce;
    }
  }

  // Debug output
  if (
    Math.floor(getTime()) % 2 === 0 &&
    Math.floor(getTime() * 10) % 10 === 0
  ) {
    //print("Player Y: " + playerPos.y.toFixed(2) + " | Score: " + score.toFixed(1));
  }

  // Game over - fell off bottom of screen
  if (playerPos.y < -1.3) {
    print("GAME OVER! Final Score: " + score.toFixed(0));
    gameOver();
  }
});

// Calculate background height and number needed to fill screen
function calcBackgroundParams() {
  if (!backgroundPrefab) return false;
  // Create a temp instance to measure size
  var tempObj = backgroundPrefab.instantiate(backgroundParent);
  var tempTransform = tempObj.getComponent("Component.ScreenTransform");
  if (!tempTransform) {
    tempObj.destroy();
    return false;
  }
  var size = tempTransform.anchors.getSize();
  backgroundHeight = size.y;
  // Screen height in Snap coordinates is 2.0 (from -1 to 1)
  numBackgrounds = Math.ceil(2.0 / backgroundHeight) + 2; // +2 for buffer
  tempObj.destroy();
  return true;
}

// Spawn initial backgrounds so first touches bottom (y = -1), each next above previous
function initBackgrounds() {
  if (!backgroundPrefab || !backgroundParent) return;
  if (!calcBackgroundParams()) return;
  // Destroy any existing backgrounds
  for (var i = backgrounds.length - 1; i >= 0; i--) {
    var bg = backgrounds[i];
    if (bg && bg.sceneObject) {
      bg.sceneObject.destroy();
    }
  }
  backgrounds = [];
  var y = -1 + backgroundHeight / 2;
  for (var i = 0; i < numBackgrounds; i++) {
    var bgObj = backgroundPrefab.instantiate(backgroundParent);
    var bgTransform = bgObj.getComponent("Component.ScreenTransform");
    if (bgTransform) {
      bgTransform.anchors.setCenter(new vec2(0, y));
      backgrounds.push(bgTransform);
      y += backgroundHeight;
    }
  }
}

// Scroll backgrounds down by amount, destroy if off screen, spawn new at top as needed
function scrollBackgrounds(amount) {
  if (!backgroundHeight) return;
  // Move all backgrounds, remove destroyed ones immediately
  for (var i = backgrounds.length - 1; i >= 0; i--) {
    var bg = backgrounds[i];
    if (!bg || !bg.sceneObject || !bg.sceneObject.enabled) {
      backgrounds.splice(i, 1);
      continue;
    }
    var pos = bg.anchors.getCenter();
    pos.y -= amount;
    bg.anchors.setCenter(pos);
    // If background is fully off bottom, destroy it and remove from array
    if (pos.y < -1 - backgroundHeight / 2) {
      bg.sceneObject.destroy();
      backgrounds.splice(i, 1);
    }
  }
  // Spawn new backgrounds at top if needed to maintain coverage
  var maxY =
    backgrounds.length > 0
      ? Math.max.apply(
          null,
          backgrounds.map(function (b) {
            return b.anchors.getCenter().y;
          })
        )
      : -1 + backgroundHeight / 2;
  while (maxY < 1 + backgroundHeight / 2) {
    var bgObj = backgroundPrefab.instantiate(backgroundParent);
    var bgTransform = bgObj.getComponent("Component.ScreenTransform");
    if (bgTransform) {
      var newY = maxY + backgroundHeight;
      bgTransform.anchors.setCenter(new vec2(0, newY));
      backgrounds.push(bgTransform);
      maxY = newY;
    } else {
      break;
    }
  }
}

// Scroll the world down by 'amount'
function scrollWorld(amount) {
  // Scroll the floor down
  if (hasFloor && floorTransform) {
    var floorPos = floorTransform.anchors.getCenter();
    floorPos.y -= amount;
    floorTransform.anchors.setCenter(floorPos);

    // Floor scrolled off screen - hide it
    if (floorPos.y < -1.5) {
      hasFloor = false;
      floorTransform.sceneObject.enabled = false;
    }
  }

  // Scroll platforms via PlatformManager
  if (global.platformManager) {
    global.platformManager.scrollPlatforms(amount);
  }
}

// Check collision with the floor
function checkFloorCollision(playerPos) {
  if (!floorTransform) return;

  var playerSize = playerTransform.anchors.getSize();
  var playerBottom = playerPos.y - playerSize.y / 2;

  // Get floor top from actual transform
  var floorPos = floorTransform.anchors.getCenter();
  var floorSize = floorTransform.anchors.getSize();
  var floorTop = floorPos.y + floorSize.y / 2;

  if (playerBottom <= floorTop && playerBottom >= floorTop - 0.15) {
    velocityY = jumpForce;
  }
}

function resetGame() {
  // Reset floor
  hasFloor = true;
  gameStarted = true; // Start jumping immediately
  score = 0;

  // Reset floor position and show it
  if (floorTransform) {
    floorTransform.sceneObject.enabled = true;
    var floorPos = floorTransform.anchors.getCenter();
    floorPos.y = -1;
    floorTransform.anchors.setCenter(floorPos);
  }

  // Reset player position (standing on floor)
  var playerPos = playerTransform.anchors.getCenter();
  var playerSize = playerTransform.anchors.getSize();
  playerPos.y = -0.8 + playerSize.y / 2; // Stand on floor
  playerPos.x = 0; // Center
  playerTransform.anchors.setCenter(playerPos);
  velocityY = jumpForce; // Start with a jump

  // Reset backgrounds
  initBackgrounds();

  // Reset platforms via PlatformManager
  if (global.platformManager) {
    global.platformManager.resetPlatforms(-0.3);
  }

  gameOverScreen.enabled = false;
  scoreText.enabled = true;
  heightText.text = 0 + " M";

}

// Start game on first tap
function startGame() {
  print("Start Game called");
  if (!gameStarted) {
    gameStarted = true;
    velocityY = jumpForce;
  }
}

function gameOver() {
  gameStarted = false;
  global.platformManager.gameOver();
  leaderboardSideSwitcher.show();
  leaderboardRef.submitScore(Math.ceil(Math.random() * 100));
  gameOverScreen.enabled = true;
  scoreText.enabled = false;
  finalScoreText.text = "Final Height: " + Math.floor(score * 10) + " M";
}

function restartPrsessed() {
  print("Restart Pressed");
  resetGame();
  leaderboardSideSwitcher.hide();
}

script.createEvent("OnStartEvent").bind(function (eventData) {
  // Initialize backgrounds and game
  initBackgrounds();
  resetGame();

  // Listen for leaderboard show event
  if (leaderboardRef && leaderboardRef.onShow) {
    leaderboardRef.onShow.add(function () {
      print("Leaderboard shown!");
      leaderBoardOpen = true;
    });
  }

  if (leaderboardRef && leaderboardRef.onHidden) {
    leaderboardRef.onHidden.add(function () {
      print("Leaderboard hidden!");
      leaderBoardOpen = false;
    });
  }
});

script.restartPrsessed = restartPrsessed;
