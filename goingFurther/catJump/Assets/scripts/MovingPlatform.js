// MovingPlatform.js - Attach this to a platform prefab to make it move side to side


var moveSpeed = 0.5
var moveRange = 0.7

// Get the ScreenTransform
var screenTransform = script
  .getSceneObject()
  .getComponent("Component.ScreenTransform");

// Track starting position and direction
var startX = 0;
var direction = 1;
var initialized = false;

script.createEvent("UpdateEvent").bind(function (eventData) {
  if (!screenTransform) return;

  // Initialize start position on first update (after PlatformManager places it)
  if (!initialized) {
    return;
  }

  var dt = eventData.getDeltaTime();
  var pos = screenTransform.anchors.getCenter();

  // Move horizontally
  pos.x += moveSpeed * direction * dt;

  // Bounce at range limits
  if (pos.x > startX + moveRange) {
    pos.x = startX + moveRange;
    direction = -1;
  } else if (pos.x < startX - moveRange) {
    pos.x = startX - moveRange;
    direction = 1;
  }

  // Keep within screen bounds
  if (pos.x > 0.9) {
    pos.x = 0.9;
    direction = -1;
  } else if (pos.x < -0.9) {
    pos.x = -0.9;
    direction = 1;
  }

  screenTransform.anchors.setCenter(pos);
});

function canMove(newMoveSpeed) {
  startX = screenTransform.anchors.getCenter().x;
  // Randomize starting direction
  direction = Math.random() > 0.5 ? 1 : -1;
  moveSpeed = newMoveSpeed;
  initialized = true;
}

script.canMove = canMove;
