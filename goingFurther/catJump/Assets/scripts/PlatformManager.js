// PlatformManager.js - Spawns platforms from prefab

//@input Asset.ObjectPrefab platformPrefab
/** @type {ObjectPrefab} */
var platformPrefab = script.platformPrefab;

//@input Asset.ObjectPrefab breakablePrefab
/** @type {ObjectPrefab} */
var breakablePrefab = script.breakablePrefab;

//@input SceneObject parentObject
/** @type {SceneObject} */
var parentObject = script.parentObject;


// Platform settings
var platformSpacing = 0.3;      // Vertical distance between platforms
var recycleThreshold = -1.3;    // Y position where platforms get destroyed
var spawnThreshold = 0.8;       // Spawn new platform when highest is below this
var minX = -0.8;                // Left boundary for platform X
var maxX = 0.8;                 // Right boundary for platform X

// Difficulty scaling
var basePlatformScale = 1.0;    // Starting platform scale
var minPlatformScale = 0.5;     // Minimum platform scale (50% of original)
var baseBreakableChance = 0.0;  // 10% chance at start
var maxBreakableChance = 0.9;   // 50% max chance of breakable
var baseMovingChance = 0.00;    // 5% moving at start
var maxMovingChance = 0.8;      // 60% max chance of moving
var baseMovingSpeed = 0.5;      // Starting move speed
var maxMovingSpeed = 1.5;       // Max move speed at full difficulty
var difficultyRampRate = 50;    // Platforms spawned before max difficulty

// Tricky placement settings
var baseSpacingVariation = 0;       // Extra spacing variation at start
var maxSpacingVariation = 0.15;     // Max extra vertical gap
var lastPlatformX = 0;              // Track last platform X for zigzag

var platformsSpawned = 0;

// Track spawned platforms
var platforms = [];
var breakablePlatforms = [];  // Track which platforms are breakable
var highestPlatformY = 0;       // Track the highest platform position

// Expose the platform manager globally
global.platformManager = script;




// Spawn a new platform at specific X and Y position
function spawnPlatformAt(x, y) {
    if (!platformPrefab) {
        print("ERROR: No platform prefab assigned!");
        return null;
    }
    
    // Calculate difficulty based on platforms spawned
    var difficulty = Math.min(platformsSpawned / difficultyRampRate, 1.0);
    
    // Determine platform type based on difficulty
    var breakableChance = baseBreakableChance + (maxBreakableChance - baseBreakableChance) * difficulty;
    var movingChance = baseMovingChance + (maxMovingChance - baseMovingChance) * difficulty;
    
    var prefabToSpawn = platformPrefab;
    var isBreakable = false;
    var isMoving = false;
    
    // Roll for breakable
    if (breakablePrefab && Math.random() < breakableChance) {
        prefabToSpawn = breakablePrefab;
        isBreakable = true;
    }
    
    // Separate roll for moving (any platform can move)
    if (Math.random() < movingChance) {
        isMoving = true;
    }

    var newPlatform = prefabToSpawn.instantiate(parentObject);
    var screenTransform = newPlatform.getComponent("Component.ScreenTransform");
    
    if (screenTransform) {
        // Scale platform smaller over time
        var scaleMultiplier = basePlatformScale - (basePlatformScale - minPlatformScale) * difficulty;
        var currentSize = screenTransform.anchors.getSize();
        var newSize = new vec2(currentSize.x * scaleMultiplier, currentSize.y);
        screenTransform.anchors.setSize(newSize);
        
        var pos = new vec2(x, y);
        screenTransform.anchors.setCenter(pos);
        platforms.push(screenTransform);
        
        // Track for zigzag placement
        lastPlatformX = x;
        
        // Mark breakable platforms
        if (isBreakable) {
            breakablePlatforms.push(screenTransform);
        }
        
        // Mark moving platforms with movement data
        if (isMoving) {
            var moveSpeed = baseMovingSpeed + (maxMovingSpeed - baseMovingSpeed) * difficulty;
            print("Spawning moving platform at Y: " + y.toFixed(2) + " Speed: " + moveSpeed.toFixed(2));
            var movingScript = newPlatform.getComponent("Component.ScriptComponent");
            if(movingScript){
                movingScript.canMove(moveSpeed);
            }
        }
        
        if (y > highestPlatformY) {
            highestPlatformY = y;
        }
    }
    platformsSpawned++;
    
    return newPlatform;
}

// Scroll all platforms down by a given amount
script.scrollPlatforms = function(amount) {
    highestPlatformY -= amount;
    
    // Scroll existing platforms and remove ones that are off screen
    for (var i = platforms.length - 1; i >= 0; i--) {
        var platform = platforms[i];
        if (!platform || !platform.sceneObject) {
            platforms.splice(i, 1);
            continue;
        }
        
        var pos = platform.anchors.getCenter();
        pos.y -= amount;
        
        // Destroy platforms that scroll off the bottom
        if (pos.y < recycleThreshold) {
            platform.sceneObject.destroy();
            platforms.splice(i, 1);
        } else {
            platform.anchors.setCenter(pos);
        }
    }
    
    // Spawn new platforms at the top if needed
    while (highestPlatformY + platformSpacing < spawnThreshold) {
        // Add variable spacing based on difficulty
        var difficulty = Math.min(platformsSpawned / difficultyRampRate, 1.0);
        var spacingVariation = baseSpacingVariation + (maxSpacingVariation - baseSpacingVariation) * difficulty;
        var extraSpacing = Math.random() * spacingVariation;
        
        highestPlatformY += platformSpacing + extraSpacing;
        spawnPlatformAt(getRandomX(), highestPlatformY);
    }
};

// Reset platforms to starting positions
script.resetPlatforms = function(startY) {
    startY = startY || -0.3;
    
    platformsSpawned = 0;
    lastPlatformX = 0;  // Reset zigzag tracking
    
    // Destroy all existing platforms
    for (var i = 0; i < platforms.length; i++) {
        if (platforms[i] && platforms[i].sceneObject) {
            platforms[i].sceneObject.destroy();
        }
    }
    platforms = [];
    breakablePlatforms = [];  // Clear breakable tracking
    highestPlatformY = startY;
    
    // Spawn initial platforms - first ones at the sides so player can bounce on floor
    var y = startY;
    var platformIndex = 0;
    while (y < spawnThreshold) {
        // First 2 platforms go to left and right sides
        if (platformIndex === 0) {
            spawnPlatformAt(minX + 0.1, y);  // Left side
        } else if (platformIndex === 1) {
            spawnPlatformAt(maxX - 0.1, y);  // Right side
        } else {
            spawnPlatformAt(getRandomX(), y);  // Random X for the rest
        }
        highestPlatformY = y;  // Set to actual spawned position
        y += platformSpacing;
        platformIndex++;
    }
};

// Check collision between player and platforms
script.checkCollision = function(playerPos, playerSize) {
    var playerBottom = playerPos.y - (playerSize.y / 2);
    var playerLeft = playerPos.x - (playerSize.x / 2);
    var playerRight = playerPos.x + (playerSize.x / 2);
    
    for (var i = 0; i < platforms.length; i++) {
        var platform = platforms[i];
        if (!platform || !platform.sceneObject || !platform.sceneObject.enabled) continue;
        
        var platPos = platform.anchors.getCenter();
        var platSize = platform.anchors.getSize();
        
        var platTop = platPos.y + (platSize.y / 2);
        var platLeft = platPos.x - (platSize.x / 2);
        var platRight = platPos.x + (platSize.x / 2);
        
        // Skip platforms that are off visible screen area
        // Platform must be visible (top above -1.0) and player must be able to reach it
        if (platTop < -1.0 || platPos.y > 1.2) continue;
        
        // Also skip if platform is too far below the player
        if (platTop < playerBottom - 0.2) continue;
        
        var verticalHit = (playerBottom <= platTop) && (playerBottom >= platTop - 0.15);
        var horizontalHit = (playerRight > platLeft) && (playerLeft < platRight);
        
        if (verticalHit && horizontalHit) {
            // Debug: print which platform was hit
            print("Hit platform at Y: " + platPos.y.toFixed(2) + " (top: " + platTop.toFixed(2) + ")");
            
            // Check if this platform is breakable
            var breakableIndex = breakablePlatforms.indexOf(platform);
            if (breakableIndex !== -1) {
                // Destroy breakable platform after bounce
                platform.sceneObject.destroy();
                platforms.splice(i, 1);
                breakablePlatforms.splice(breakableIndex, 1);
            }
            return true;
        }
    }
    
    return false;
};

// Helper: Get random X position within bounds
function getRandomX() {
    return minX + (Math.random() * (maxX - minX));
}




function gameOver(){
   for (var i = 0; i < platforms.length; i++) {
        if (platforms[i] && platforms[i].sceneObject) {
            platforms[i].sceneObject.destroy();
        }
    }
    platforms = [];
    breakablePlatforms = [];  // Clear breakable tracking
    highestPlatformY = 0;   

}

script.gameOver = gameOver;
// Initialize with starting platforms
script.resetPlatforms(-0.3);
print("PlatformManager ready - using prefab spawning");
