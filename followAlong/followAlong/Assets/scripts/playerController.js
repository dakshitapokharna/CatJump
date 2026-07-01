//@input Component.ScreenTransform playerTransform
/** @type {ScreenTransform} */
var playerTransform = script.playerTransform;

//@input Component.ScreenTransform floorTransform
/** @type {ScreenTransform} */
var floorTransform = script.floorTransform;

//@input Component.ScriptComponent platformHandler
/** @type {ScriptComponent} */
var platformHandler = script.platformHandler;

//@input Component.Text scoreText
/** @type {Text} */
var scoreText = script.scoreText;

//@input SceneObject gameOverScreen
/** @type {SceneObject} */
var gameOverScreen = script.gameOverScreen;

//@input Component.Text finalScoreText
/** @type {Text} */
var finalScoreText = script.finalScoreText;

//@input Component.ScriptComponent leaderboardRef
/** @type {ScriptComponent} */
var leaderboardRef = script.leaderboardRef;

var velocityY = 0;
var gravity = -3;
var jumpForce = 1.8;
var targetX = 0;
var moveSpeed = 5;
var hasFloor = false;
var gameStarted = true;
var score = 0;
var playerAnchorY = -0.1;
var leaderboardSS;
var leaderboardOpen = false;

script.createEvent("TouchMoveEvent").bind(function (eventData) {

    //are we showing the leaderboard?
  if (leaderboardOpen) {
    return;
  }

  if (leaderboardSS) {
    //hide the leaderboard side switcher
    leaderboardSS.hide();
  }

  //get the x touch position in screen space
  var touchPos = eventData.getTouchPosition();
  targetX = playerTransform.screenPointToParentPoint(touchPos).x;
});

script.createEvent("UpdateEvent").bind(function (eventData) {
  if (!gameStarted) {
    return;
  }

  //get the delta time
  var dt = eventData.getDeltaTime();
  //get the player position
  var playerPos = playerTransform.anchors.getCenter();

  //update velocitys and horizontal lerping
  velocityY += gravity * dt;
  playerPos.y += velocityY * dt;
  var diff = targetX - playerPos.x;
  playerPos.x += diff * moveSpeed * dt;

  //check if we need to scroll the world
  if (playerPos.y > playerAnchorY) {
    var scrollAmount = playerPos.y - playerAnchorY;
    scrollWorld(scrollAmount);
    playerPos.y = playerAnchorY;

    //update score
    score += scrollAmount;
    scoreText.text = Math.floor(score * 10).toString() + " M";
  }

  //set the player position
  playerTransform.anchors.setCenter(playerPos);

  //are we falling?
  if (velocityY <= 0) {

    //check floor collision
    if (hasFloor) {
      checkFloorCollision(playerPos);
    }   
    //check platform collision
    var playerSize = playerTransform.anchors.getSize();
    if (platformHandler.checkCollision(playerPos, playerSize)) {
      velocityY = jumpForce;
    }
  }
    //check if we fell off the screen
  if (playerPos.y < -1.3) {
    gameOver();
  }
});

function gameOver() {
    //handle game over logic
  gameStarted = false;
  platformHandler.gameOver();
  gameOverScreen.enabled = true;
  finalScoreText.text =
    "Final Score: " + Math.floor(score * 10).toString() + " M";
  scoreText.getSceneObject().enabled = false;
  leaderboardSS.show();
  leaderboardRef.submitScore(Math.floor(score * 10));
}

function checkFloorCollision(playerPos) {
    //get player and floor sizes and positions
  var playerSize = playerTransform.anchors.getSize();
  var playerBottom = playerPos.y - playerSize.y / 2;

  var floorPos = floorTransform.anchors.getCenter();
  var floorSize = floorTransform.anchors.getSize();
  var floorTop = floorPos.y + floorSize.y / 2;

  //check for collision
  if (playerBottom <= floorTop && playerBottom >= floorTop - 0.15) {
    velocityY = jumpForce;
  }
}

function scrollWorld(amount) {

  if (hasFloor) {
    //scroll the floor
    var floorPos = floorTransform.anchors.getCenter();
    floorPos.y -= amount;
    floorTransform.anchors.setCenter(floorPos);

    //disable floor if it goes off screen
    if (floorPos.y < -1.5) {
      hasFloor = false;
      floorTransform.getSceneObject().enabled = false;
    }
  }
  //scroll platforms
  platformHandler.scrollPlatforms(amount);
}

function initGame() {

    //set initial game state
  hasFloor = true;
  gameStarted = true;
  score = 0;

  floorTransform.getSceneObject().enabled = true;
  var floorPos = floorTransform.anchors.getCenter();
  floorPos.y = -1;
  floorTransform.anchors.setCenter(floorPos);

  var playerPos = playerTransform.anchors.getCenter();
  var playerSize = playerTransform.anchors.getSize();

  playerPos.y = -0.8 + playerSize.y / 2;
  playerPos.x = 0;
  playerTransform.anchors.setCenter(playerPos);

  velocityY = jumpForce;
  global.touchSystem.touchBlocking = true;

  scoreText.text = "0 M";
  gameOverScreen.enabled = false;
}

script.createEvent("OnStartEvent").bind(function (eventData) {
  initGame();

  //get the side switcher for the leaderboard
  leaderboardSS = leaderboardRef.getSideSwitcher();

  //handle leaderboard show/hide events
  leaderboardRef.onShow.add(function () {
    leaderboardOpen = true;
  });

  leaderboardRef.onHidden.add(function () {
    leaderboardOpen = false;
  });
});
