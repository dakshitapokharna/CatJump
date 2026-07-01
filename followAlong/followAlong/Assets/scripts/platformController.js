//@input Asset.ObjectPrefab platformPrefab
/** @type {ObjectPrefab} */
var platformPrefab = script.platformPrefab;


//@input SceneObject platformParent
/** @type {SceneObject} */
var platformParent = script.platformParent;

//platform configuration
var platformSpacing = 0.3;
var recycleThreshold = -1.3
var spawnTheshold = 0.8;
var minX = -0.8
var maxX = 0.8
var startY = -0.3;

var platforms = [];
var highestPlatformY = 0;

//returns a random x position within the allowed range
function getRandomX(){
    return minX + (Math.random() * (maxX - minX))
}

//spawns a platform at the given x and y position
function spawnPlatformAt(x, y){

    //instantiate platform prefab
    var newPlatform = platformPrefab.instantiate(platformParent);
    //get the screen transform component
    var screenTransformRef = newPlatform.getComponent("Component.ScreenTransform");

    if(screenTransformRef){
        //set position and add to array
        screenTransformRef.anchors.setCenter(new vec2(x, y));
        platforms.push(screenTransformRef);
    }

    //update highest platform y
    if(y > highestPlatformY){
        highestPlatformY = y;
    }
}



function initPlatforms(){

    //spawn initial platforms
    var y = startY
    highestPlatformY = startY

    var spawnIndex = 0;

    //spawn platforms in a pattern for the first two
    while(y < spawnTheshold){

        if(spawnIndex == 0){
            spawnPlatformAt(minX + 0.1, y);
        }
        else if(spawnIndex == 1){
            spawnPlatformAt(maxX - 0.1, y);
        }
        else{
            spawnPlatformAt(getRandomX(), y);
        }
        highestPlatformY = y;
        y += platformSpacing;
        spawnIndex++
    }
}



function checkCollision(playerPos, playerSize){
    //get player bounds
    var playerBottom = playerPos.y - (playerSize.y / 2);
    var playerLeft = playerPos.x - (playerSize.x / 2);
    var playerRight = playerPos.x + (playerSize.x / 2);

    //check each platform for collision
    for(var i = 0; i < platforms.length; i++){
        var platform = platforms[i];
        if(!platform){
            continue;
        }
        //get platform bounds
        var platPos = platform.anchors.getCenter();
        var platSize = platform.anchors.getSize();
        var platTop = platPos.y + (platSize.y / 2);
        var platLeft = platPos.x - (platSize.x / 2);
        var platRight = platPos.x + (platSize.x / 2);


        if(platTop < -1 || platPos > 1.2) continue
        //check for collision
        var verticalHit = (playerBottom <= platTop) && (playerBottom >= platTop - 0.15);
        var horizontalHit = (playerRight >= platLeft) && (playerLeft <= platRight);

        if(verticalHit && horizontalHit){
            return true;
        }

    }

    return false;
}



function scrollPlatforms(amount){
    //scroll all platforms down
    highestPlatformY -= amount;
    for(var i = platforms.length -1; i >=0; i--){
        var platform = platforms[i];
        if(!platform){
            platforms.splice(i, 1);
            continue;
        }

        var pos = platform.anchors.getCenter();
        pos.y -= amount;
        if(pos.y < recycleThreshold){
            //remove platform
            platform.getSceneObject().destroy();
            platforms.splice(i, 1);
        }
        else{
            //update position
            platform.anchors.setCenter(pos);
        }


    }

    //spawn new platforms if needed
    while(highestPlatformY + platformSpacing < spawnTheshold){
        highestPlatformY += platformSpacing;
        spawnPlatformAt(getRandomX(), highestPlatformY);
    }


}

function gameOver(){
    //destroy all platforms
    for(var i = 0; i < platforms.length; i++){
        var platform = platforms[i];
        if(platform){
            platform.getSceneObject().destroy();
        }
    }
    //clear platform array
    platforms = [];
}


script.createEvent("OnStartEvent").bind(function(eventData){
    initPlatforms();
});




//exposes functions to other scripts
script.checkCollision = checkCollision;
script.scrollPlatforms = scrollPlatforms;
script.gameOver = gameOver;