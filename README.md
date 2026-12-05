# Shark-game 🦈
## Game description
#### This is a simple eating Shark game where you, as the shark, have to eat the most fish under 90 seconds while they swim away from you and hide in the pink coral. The fish can detect when you are near so try to find the best strategy to trap them 😉.

https://github.com/user-attachments/assets/17cb0d79-303e-4550-9923-d308c1fad022

## Tech stack
#### Server (game logic)
C: the whole game runs on the server (movement, collisions, map generation, timer, score).
Mongoose: a small C networking library (mongoose.c / mongoose.h) that provides the WebSocket server on port 8000.
GCC and Make: compile the server, as defined in your Makefile.
Math library (-lm): used for distance calculations.

#### Client (display)
HTML5: the page, with a <canvas> for the game and the Start button.
CSS: page layout and button style.
JavaScript (vanilla): no framework. It handles drawing, sprite animation, keyboard input and the timer display.
Canvas 2D API: draws the background layers, sprites and text.

#### Communication
WebSocket: the browser and server talk in real time. The browser sends key presses and the Start command, and the server sends the game state about 60 times per second.
JSON: the format of the messages the server sends (map and game state).


## How to run the game
#### ⚠️ You will need a Linux terminal (or WSL on Windows) with gcc and make installed.

##### 1. Build the server (to do the first time only)
Download the repository, open a terminal in the game folder and type:
```
    make clean
    make
```
##### 2. start the server
```
  ./serveur
```
Leave this terminal open. You should see: Your application running on port 8000 is available

##### 3. Play
Move to your file and double-click on "index.html" to open it in your browser, then click Start.

Controls: arrow keys or Z / Q / S / D to move.

##### 4. End game
When you are done playing, go back to your terminal and press Ctrl + C to end the program.

#### Notes: Always start the server before opening "index.html". If the page was opened first, start the server and refresh the page. The image/ folder must stay next to index.html. If you change a .h file, run make clean then make again.

## Algorithmes used
#### Fish movement 🐟: 
A fish has two behaviors. When the shark is more than 150 pixels away, the fish is calm: every second it picks a random direction, and it bounces back when it hits an obstacle. When the shark comes within 150 pixels, the fish panics. It first scans the grid to find the closest safe place (using straight-line distance), then uses the A* pathfinding algorithm to find a route there. A* works on the tile grid, can move in 8 directions (a straight step costs 10, a diagonal step costs 14), and uses the Manhattan distance as its estimate of the remaining distance. Tiles near the shark get an extra cost, so the fish avoids running past it. The fish only takes the first step of the path each frame, so the route is recalculated continuously as the shark moves.

#### Collisions 🧱: 
The shark and the fish are treated as small squares. A move is blocked if any of the four corners lands on an obstacle tile in the map grid. Safe places(the pink coral) are also blocked for the shark. The shark's horizontal and vertical movements are tested separately, so it slides along walls instead of getting stuck.

#### Map generation 🗺️:
Each new game builds a fresh map. Two safe places are placed at random along the bottom. Then every free tile gets a 5% chance of becoming an obstacle, either a single tile or a 2x2 block. Obstacles are never placed near the shark, the fish, or the safe places. A fish standing in a safe place fades out until it is invisible.

#### Game loop 🔁: 
The server runs the game at about 60 updates per second and sends the positions to the browser over a WebSocket. The browser only draws. It turns the sprites toward their direction of movement and plays the sprite animations.


## Images used
#### Shark --> Art by MutterPixel Studio
#### fish and background --> Art by AshenThrone
#### Pink coral --> Art by 	Broken_Shape
#### Reef rock --> Art by Animalsanmore

