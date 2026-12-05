// --- Initialisation ---
const canvas = document.getElementById('jeuCanvas');
const ctx = canvas.getContext('2d');


//initialisation des images
const imgObstacle1 = new Image();
imgObstacle1.src = 'image/mur.png';
const imgObstacle2 = new Image();
imgObstacle2.src = 'image/mur.png';
const imgsafe = new Image();
imgsafe.src = 'image/safe2.png'
const imgproie = new Image();
imgproie.src = 'image/fish.png'
const imgjoueur = new Image();
imgjoueur.src = 'image/shark2.png'

// ==========================================================================================
// >>> MODIF : image de fond + spritesheet du poisson (2x2 frames de 64x64)
// ==========================================================================================
// Fond en 3 couches (Ocean0 = tout au fond, Ocean1 = milieu, Ocean2 = premier plan)
function chargerCouche(nom) {
    const img = new Image();
    img.onerror = () => console.error("Image INTROUVABLE :", img.src, "-> verifie le nom/dossier/extension");
    img.src = 'image/' + nom;
    return img;
}
const imgOcean0 = chargerCouche('Ocean0.png'); // degrade d'eau (256x800, le haut est transparent)
const imgOcean1 = chargerCouche('Ocean1.png'); // epave (391x195)
const imgOcean2 = chargerCouche('Ocean2.png'); // rochers du premier plan (1024x322)

// false = les rochers (Ocean2) sont dessines derriere les poissons/requin (ils restent toujours visibles)
// true  = les rochers sont dessines PAR-DESSUS le jeu (vrai premier plan, mais ils peuvent cacher les poissons)
const OCEAN2_DEVANT_JEU = false;

// Couche 0 : eau. On ignore le haut transparent (le "ciel") et on etire le reste sur tout le canvas
function dessinerOcean0() {
    if (!imgOcean0.complete || imgOcean0.naturalWidth === 0) return;
    const debut = 220; // premiere ligne de pixels non transparente dans Ocean0.png
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(imgOcean0, 0, debut, imgOcean0.naturalWidth, imgOcean0.naturalHeight - debut,
                  0, 0, canvas.width, canvas.height);
}

// Couche 1 : epave, posee sur le fond (en partie cachee par les rochers de la couche 2)
function dessinerOcean1() {
    if (!imgOcean1.complete || imgOcean1.naturalWidth === 0) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(imgOcean1, 350, 372, 220, 110); // x, y, largeur, hauteur (a ajuster si besoin)
}

// Couche 2 : rochers, colles en bas du canvas sur toute la largeur
function dessinerOcean2() {
    if (!imgOcean2.complete || imgOcean2.naturalWidth === 0) return;
    ctx.imageSmoothingEnabled = false;
    const h = imgOcean2.naturalHeight * canvas.width / imgOcean2.naturalWidth;
    ctx.drawImage(imgOcean2, 0, canvas.height - h, canvas.width, h);
}

const imgPoissonAnim = new Image();
imgPoissonAnim.src = 'image/normalswim.png'; // mets normalswim.png dans le dossier image/

// Systeme d'animation generique : une image decoupee en cols x rows frames
//  - frames : nombre de frames utilisees, fps : vitesse de l'animation
const animPoisson = { img: imgPoissonAnim, cols: 2, rows: 2, frames: 4, fps: 8 };

// Animations du requin (2 bandes horizontales de 9 frames de 64x64)
const imgRequinNage = new Image();
imgRequinNage.src = 'image/spr_shark_move_strip9.png';
const imgRequinAttaque = new Image();
imgRequinAttaque.src = 'image/spr_shark_attack_strip9.png';
const animRequinNage = { img: imgRequinNage, cols: 9, rows: 1, frames: 9, fps: 10 };    // en boucle
const animRequinAttaque = { img: imgRequinAttaque, cols: 9, rows: 1, frames: 9, fps: 18 }; // une seule fois (~0.5 s)

// Poisson mort (affiche 3 secondes a l'endroit ou il a ete mange)
const imgPoissonMort = new Image();
imgPoissonMort.src = 'image/staticdead.png';
const DUREE_POISSON_MORT = 3000; // ms
let poissonsMorts = [];          // { x, y, t0 }
let attaqueDebut = -1e9;         // instant du dernier debut d'attaque (performance.now())

// true = quand le requin va vers la gauche, on le retourne (miroir) au lieu de l'avoir a l'envers
// mets false pour retrouver l'ancien comportement (rotation simple)
const FLIP_REQUIN = true;

// Dessine la frame courante d'une animation (decalage = pour desynchroniser les poissons)
function dessinerAnim(anim, dx, dy, dw, dh, decalage = 0) {
    if (!anim.img.complete || anim.img.naturalWidth === 0) return; // image pas (encore) chargee
    const fw = anim.img.naturalWidth / anim.cols;
    const fh = anim.img.naturalHeight / anim.rows;
    const frame = anim.frames > 1
        ? Math.floor((performance.now() + decalage) / (1000 / anim.fps)) % anim.frames
        : 0;
    ctx.drawImage(anim.img, (frame % anim.cols) * fw, Math.floor(frame / anim.cols) * fh, fw, fh, dx, dy, dw, dh);
}
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================



// On utilise un Set pour mémoriser les cases déjà dessinées dans un bloc 2x2
let casesTraitees = new Set();
let safeTraitees = new Set();


// Variables pour stocker les données du serveur
let mapData = null;
let mapW = 0, mapH = 0, tileSize = 0;
let joueur = { x: 200, y: 200 };

// NOUVEAU : On prépare des tableaux pour stocker les données des 3 poissons
let bots_x = [0, 0, 0];
let bots_y = [0, 0, 0];
let bots_vis = [1.0, 1.0, 1.0];
let bots_panique = [0, 0, 0];

// ==========================================================================================
// >>> MODIF : angle des poissons (calcule a partir de leur deplacement) + etat de la partie
// ==========================================================================================
let bots_angle = [Math.PI, Math.PI, Math.PI]; // le sprite regarde vers la gauche par defaut

let jeuActif = false;        // la partie est-elle en cours ?
let partieTerminee = false;  // vrai quand le timer arrive a 0
let tempsRestant = 90000;   // en millisecondes (envoye par le serveur)
const btnStart = document.getElementById('btnStart');
btnStart.addEventListener('click', () => {
    ws.send("START");
    btnStart.blur(); // evite que Espace/Entree relance le bouton
});
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================


// Variable globale 
let joueurAngle = 0;
let move_haut = false, move_bas = false, move_gauche = false, move_droite = false;
let score = 0; // Variable pour stocker le score

// --- Connexion WebSocket ---
const ws = new WebSocket('ws://localhost:8000');

ws.onopen = () => {
    console.log("Connecté au serveur !");
    // Dès qu'on est connecté, on demande la carte au serveur
    ws.send("INIT");
};

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);

    if (data.type === "map") {
        // Le serveur nous envoie la carte
        mapData = data.data;
        mapW = data.w;
        mapH = data.h;
        tileSize = data.size;
    }
    else if (data.type === "state") {
        // Le serveur nous envoie les positions à 60 FPS
        joueur.x = data.x;
        joueur.y = data.y;

// ==========================================================================================
// >>> MODIF : calcul de l'angle de chaque poisson avant de remplacer les anciennes positions
// ==========================================================================================
        for (let i = 0; i < 3; i++) {
            const ddx = data.bx[i] - bots_x[i];
            const ddy = data.by[i] - bots_y[i];
            // on ignore les gros sauts (reapparition) et l'immobilite (on garde l'ancien angle)
            if ((ddx !== 0 || ddy !== 0) && Math.abs(ddx) < 20 && Math.abs(ddy) < 20) {
                bots_angle[i] = Math.atan2(ddy, ddx);
            }
        }
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
// ==========================================================================================
// >>> MODIF : detection d'un poisson mange : le score a augmente et le poisson a 'saute' (reapparition)
// ==========================================================================================
        if (data.score > score) {
            attaqueDebut = performance.now(); // lance l'animation d'attaque du requin
            for (let i = 0; i < 3; i++) {
                if (Math.abs(data.bx[i] - bots_x[i]) >= 8 || Math.abs(data.by[i] - bots_y[i]) >= 8) {
                    // le poisson mort reste a l'ancienne position (celle ou il a ete mange)
                    poissonsMorts.push({ x: bots_x[i], y: bots_y[i], t0: performance.now() });
                }
            }
        }
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
        // NOUVEAU : Récupération des tableaux pour les 3 poissons
        bots_x = data.bx;
        bots_y = data.by;
        bots_panique = data.bp;
        bots_vis = data.vis;

        score = data.score;

// ==========================================================================================
// >>> MODIF : timer + etat de la partie + affichage du bouton Start
// ==========================================================================================
        tempsRestant = data.t;
        const etaitActif = jeuActif;
        jeuActif = (data.actif === 1);
        if (jeuActif) partieTerminee = false;
        if (jeuActif && !etaitActif) poissonsMorts = []; // nouvelle partie : on efface les poissons morts
        if (etaitActif && !jeuActif) partieTerminee = true; // le timer vient de finir
        btnStart.style.display = jeuActif ? 'none' : 'block';
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

        // On redessine tout
        dessinerJeu();
    }
};

// --- Fonction de Dessin ---
function dessinerJeu() {
    // 1. On efface tout le canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
// ==========================================================================================
// >>> MODIF : dessin du fond en 3 couches (directement dans le canvas)
// ==========================================================================================
    ctx.fillStyle = "#006994"; // couleur de secours si les images ne sont pas chargees
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    dessinerOcean0();
    dessinerOcean1();
    if (!OCEAN2_DEVANT_JEU) dessinerOcean2();
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
    // --- POUR LA NETTETÉ DES IMAGES ---
    ctx.imageSmoothingEnabled = false;

    // 2. On dessine la carte (les murs, safe place et algue)
    if (mapData) {
        casesTraitees.clear(); // On vide le Set à chaque nouveau dessin
        safeTraitees.clear();

        for (let y = 0; y < mapH; y++) {
            for (let x = 0; x < mapW; x++) {
                let index = y * mapW + x;

                // Si cette case a déjà été dessinée par un bloc 2x2, on passe à la suivante
                if (casesTraitees.has(index)) continue;

                if (mapData[index] === 1) {
                    // VERIFICATION : Est-ce le début d'un bloc 2x2 ?
                    let aDroite = (x + 1 < mapW) && (mapData[y * mapW + (x + 1)] === 1);
                    let enBas = (y + 1 < mapH) && (mapData[(y + 1) * mapW + x] === 1);
                    let enDiagonale = (y + 1 < mapH && x + 1 < mapW) && (mapData[(y + 1) * mapW + (x + 1)] === 1);

                    if (aDroite && enBas && enDiagonale) {
                        // C'est un gros bloc !
                        ctx.drawImage(imgObstacle1, (x - 0.5) * tileSize, (y - 0.5) * tileSize, tileSize * 3, tileSize * 3);

                        // On marque les 3 autres cases comme "faites"
                        casesTraitees.add(y * mapW + (x + 1));     // droite
                        casesTraitees.add((y + 1) * mapW + x);     // bas
                        casesTraitees.add((y + 1) * mapW + (x + 1)); // diagonale
                    } else {
                        // C'est un petit bloc isolé
                        ctx.drawImage(imgObstacle2, x * tileSize, y * tileSize, tileSize * 1.5, tileSize * 1.5);
                    }
                }
                else if (mapData[index] === 2) {
                    // Si cette case a déjà été dessinée par un bloc 2x2, on passe à la suivante
                    if (safeTraitees.has(index)) continue;
                    ctx.drawImage(imgsafe, (x - 1) * tileSize, (y - 1) * tileSize, tileSize * 4, tileSize * 4);

                    // On marque les 3 autres cases comme "faites"
                    safeTraitees.add(y * mapW + (x + 1));     // droite
                    safeTraitees.add((y + 1) * mapW + x);     // bas
                    safeTraitees.add((y + 1) * mapW + (x + 1)); // diagonale
                }
                else if (mapData[index] === 3) {
                    ctx.fillStyle = "#41ab39";
                    ctx.fillRect(x * tileSize, y * tileSize, tileSize, tileSize);
                }
            }
        }
    }

// ==========================================================================================
// >>> MODIF : dessin des poissons morts (3 s, avec fondu sur la derniere demi-seconde)
// ==========================================================================================
    poissonsMorts = poissonsMorts.filter(m => performance.now() - m.t0 < DUREE_POISSON_MORT);
    if (imgPoissonMort.complete && imgPoissonMort.naturalWidth > 0) {
        for (const m of poissonsMorts) {
            const reste = DUREE_POISSON_MORT - (performance.now() - m.t0);
            ctx.save();
            ctx.globalAlpha = Math.min(1, reste / 500);
            ctx.drawImage(imgPoissonMort, m.x - 30, m.y - 30, 60, 60);
            ctx.restore();
        }
    }
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

    // 3. NOUVEAU : On dessine les 3 Bots (les proies) avec une boucle
    for (let i = 0; i < 3; i++) {
        ctx.save(); // On sauvegarde l'état pour la transparence de CE poisson
        ctx.globalAlpha = bots_vis[i]; // On applique la transparence reçue du serveur pour ce poisson spécifique

// ==========================================================================================
// >>> MODIF : poisson anime + tourne vers sa direction (remplace l'ancien drawImage(imgproie, ...))
// ==========================================================================================
        ctx.translate(bots_x[i], bots_y[i]); // on se place au centre du poisson
        const a = bots_angle[i];
        if (Math.cos(a) > 0) {
            // il va vers la droite : on retourne le sprite (qui regarde a gauche) pour ne pas etre a l'envers
            ctx.rotate(a);
            ctx.scale(-1, 1);
        } else {
            ctx.rotate(a + Math.PI);
        }
        dessinerAnim(animPoisson, -30, -30, 60, 60, i * 120);
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

        ctx.restore(); // On remet l'opacité à 1.0 pour la suite
    }

    // 4. On dessine le Joueur (le requin)

    // 1. Calcul de l'angle (Direction où le joueur regarde)
    // On détermine la direction selon les touches actives
    let dx = 0;
    let dy = 0;
    if (move_haut) dy = -1;
    if (move_bas) dy = 1;
    if (move_gauche) dx = -1;
    if (move_droite) dx = 1;

    // On ne met à jour l'angle que si le joueur bouge
    if (dx !== 0 || dy !== 0) {
        joueurAngle = Math.atan2(dy, dx);
    }

    // 2. Dessin avec Rotation
    ctx.save(); // Sauvegarde l'état (important !)

    // On déplace le "pinceau" au centre du joueur
    ctx.translate(joueur.x, joueur.y);

    // On fait pivoter le canvas
    ctx.rotate(joueurAngle);

    // On dessine l'image centrée. 
// ==========================================================================================
// >>> MODIF : requin anime nage / attaque (remplace l'ancien drawImage(imgjoueur, ...), memes position et taille)
// ==========================================================================================
    const enAttaque = (performance.now() - attaqueDebut) < 1000 * animRequinAttaque.frames / animRequinAttaque.fps;
    if (FLIP_REQUIN && Math.cos(joueurAngle) < 0) ctx.scale(1, -1); // miroir vertical : pas a l'envers vers la gauche
    if (enAttaque) {
        // decalage = -attaqueDebut pour que l'attaque commence a la frame 0
        dessinerAnim(animRequinAttaque, -90, -50, 100, 100, -attaqueDebut);
    } else {
        dessinerAnim(animRequinNage, -90, -50, 100, 100);
    }
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

    ctx.restore(); // On remet le canvas droit pour la suite

// ==========================================================================================
// >>> MODIF : rochers au premier plan, par-dessus le jeu (seulement si OCEAN2_DEVANT_JEU = true)
// ==========================================================================================
    if (OCEAN2_DEVANT_JEU) dessinerOcean2();
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
    // 5. On dessine le Score au-dessus de la map
    ctx.fillStyle = "white";
    ctx.font = "bold 24px Arial";
    ctx.shadowColor = "black";
    ctx.shadowBlur = 4;
    ctx.fillText("Score : " + score, 20, 40);
    ctx.shadowBlur = 0; // On réinitialise l'ombre

// ==========================================================================================
// >>> MODIF : timer en haut a droite + message de fin de partie
// ==========================================================================================
    const sec = Math.ceil(tempsRestant / 1000);
    const txtTimer = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    ctx.textAlign = "right";
    ctx.fillStyle = (jeuActif && sec <= 10) ? "#ff5555" : "white"; // rouge sur les 10 dernieres secondes
    ctx.font = "bold 24px Arial";
    ctx.shadowColor = "black";
    ctx.shadowBlur = 4;
    ctx.fillText(txtTimer, canvas.width - 20, 40);

    if (partieTerminee) {
        ctx.textAlign = "center";
        ctx.fillStyle = "white";
        ctx.font = "bold 40px Arial";
        ctx.fillText("Temps écoulé !", canvas.width / 2, canvas.height / 2 - 70);
        ctx.font = "bold 28px Arial";
        ctx.fillText("Score final : " + score, canvas.width / 2, canvas.height / 2 - 25);
    }
    ctx.shadowBlur = 0;
    ctx.textAlign = "left"; // on remet l'alignement par defaut
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
}

// --- Gestion des touches du clavier ---
// Quand on appuie sur une touche (+HAUT, +BAS...)
document.addEventListener('keydown', (e) => {
    if (e.key === "ArrowUp" || e.key === "z") { ws.send("+HAUT"); move_haut = true; }
    if (e.key === "ArrowDown" || e.key === "s") { ws.send("+BAS"); move_bas = true; }
    if (e.key === "ArrowLeft" || e.key === "q") { ws.send("+GAUCHE"); move_gauche = true; }
    if (e.key === "ArrowRight" || e.key === "d") { ws.send("+DROITE"); move_droite = true; }
});

// Quand on relâche une touche (-HAUT, -BAS...)
document.addEventListener('keyup', (e) => {
    if (e.key === "ArrowUp" || e.key === "z") { ws.send("-HAUT"); move_haut = false; }
    if (e.key === "ArrowDown" || e.key === "s") { ws.send("-BAS"); move_bas = false; }
    if (e.key === "ArrowLeft" || e.key === "q") { ws.send("-GAUCHE"); move_gauche = false; }
    if (e.key === "ArrowRight" || e.key === "d") { ws.send("-DROITE"); move_droite = false; }
});