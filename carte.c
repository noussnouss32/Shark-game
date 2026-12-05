#include "carte.h"
#include <stdio.h>
#include <math.h>
#include <stdlib.h>
#include <time.h>
#include "jeu.h"

// --- Initialisation des variables ---
// C'est ici qu'elles sont réellement créées en mémoire
int grille_largeur = 600;
int grille_hauteur = 600;

// 0 = vide, 1 = obstacle, 2 = safe place
int carte[MAP_H][MAP_W] = {0};

// --- Logique de la carte ---

void generer_mur_aleatoire(float p)
{
    int x, y;
    double r;
    srand(time(NULL));

    // Conversion positions pixels en coordonnées grille
    int gjx = joueur_x / TILE_SIZE;
    int gjy = joueur_y / TILE_SIZE;

    // NOUVEAU : On stocke les coordonnées grille des 3 bots dans des tableaux locaux
    int gbx[NB_BOTS];
    int gby[NB_BOTS];
    for (int i = 0; i < NB_BOTS; i++)
    {
        gbx[i] = bot_x[i] / TILE_SIZE;
        gby[i] = bot_y[i] / TILE_SIZE;
    }

    for (x = 1; x < MAP_H - 2; x++)
    {
        for (y = 1; y < MAP_W - 2; y++)
        {
            // Condition de sécurité : On ne met pas de murs si:

            // 1. On est près du joueur
            if (abs(x - gjx) < 3 && abs(y - gjy) < 3)
                continue;

            // NOUVEAU : On vérifie si on est près de L'UN des 3 bots
            int pres_dun_bot = 0;
            for (int i = 0; i < NB_BOTS; i++)
            {
                if (abs(x - gbx[i]) < 3 && abs(y - gby[i]) < 3)
                {
                    pres_dun_bot = 1;
                    break;
                }
            }
            if (pres_dun_bot)
                continue;

            // 2. la case ACTUELLE est une safe place
            if (carte[y][x] == 2)
                continue;

            // 3. la case contient de l'algue
            if (carte[y][x] == 3)
                continue;

            // 4. les case Alentour sont des safe place ou de l'algue
            if (carte[y][x + 1] != 2 && carte[y + 1][x] != 2 && carte[y][x - 1] != 2 && carte[y - 1][x] != 2 && carte[y + 1][x + 1] != 2 && carte[y + 1][x - 1] != 2 && carte[y - 1][x - 1] != 2 && carte[y - 1][x + 1] != 2 && carte[y + 2][x + 2] != 2 && carte[y + 2][x - 2] != 2 && carte[y - 2][x - 2] != 2 && carte[y - 2][x + 2] != 2 && carte[y][x + 2] != 2 && carte[y + 2][x] != 2 && carte[y][x - 2] != 2 && carte[y - 2][x] != 2 && carte[y][x + 1] != 3 && carte[y + 1][x] != 3 && carte[y][x - 1] != 3 && carte[y - 1][x] != 3 && carte[y][x + 2] != 3 && carte[y + 2][x] != 3 && carte[y][x - 2] != 3 && carte[y - 2][x] != 3)

            {
                r = ((double)rand() / RAND_MAX);
                // Placer des murs aléatoirement avec une probabilité de moins de p
                if (r < p)
                {
                    r = ((double)rand() / RAND_MAX);
                    // Condition pour mettre des grands obtacles ou des petits
                    if (r < 0.4) // Probabilité d'avoir de grand obstacle
                    {
                        carte[y][x] = 1;
                        carte[y + 1][x] = 1;
                        carte[y][x + 1] = 1;
                        carte[y + 1][x + 1] = 1;
                    }
                    else
                    {
                        carte[y][x] = 1;
                    }
                }
            }
        }
    }
}

void generer_safe_place(void)
{
    int x, count = 2;
    float r;
    srand(time(NULL));

    // mettre des safes place au sol
    for (x = 2; x < MAP_H - 2 && count > 0; x++)
    {
        r = (float)rand() / RAND_MAX;
        if (r < 0.3)
        {

            carte[MAP_W - 1][x] = 2;
            carte[MAP_W - 1][x + 1] = 2;
            carte[MAP_W - 2][x] = 2;
            carte[MAP_W - 2][x + 1] = 2;

            // incrementer pour espacer les safes place
            x += 5;

            // décrementer le nombre de safe place
            count--;
        }
    }

    /*//Reeinitialiser le nombre de safe place
     count=2;

     // Met des safes places aux 2 coins
     for(y = 1; y< MAP_W - 2 && count > 0; y++){
        // On décide de mettre une safe place à gauche OU à droite sur cette ligne
         if (r < 0.2) {
             // Pile ou face pour choisir le côté
             if (rand() % 2 == 0) {
                 carte[y][0] = 2;
                 carte[y + 1][0] = 2;
                 carte[y][1] = 2;
                 carte[y + 1][1] = 2;

             } else {
                 carte[y][MAP_W - 1] = 2;
                 carte[y + 1][MAP_W - 1] = 2;
                 carte[y][MAP_W - 2] = 2;
                 carte[y + 1][MAP_W - 2] = 2;
             }
             y += 4; // On saute les lignes utilisées pour espacer
             count--;
         }
     }*/
}

void generer_algue(void)
{
    int x, y = MAP_W - 1, count = 3;

    // mettre de l'algue au sol
    for (x = 0; x < MAP_H - 2 && count > 0; x++)
    {

        // Verifier que la case ACTUELLE est une safe place
        if (carte[y][x] == 2)
            continue;

        // Verifier que les case Alentour sont des safe place
        if (carte[y][x + 1] != 2 && carte[y][x + 2] != 2 && carte[y][x - 1] != 2 && carte[y][x - 2] != 2 && carte[y - 1][x] != 2)
        {

            carte[MAP_W - 1][x] = 3;
            carte[MAP_W - 2][x] = 3;

            // incrementer pour espacer les safes place
            x += 3;

            // décrementer le nombre de safe place
            count--;
        }
    }
}

// initialiser la carte aléatoire (les obstacles)
void init_carte(void)
{

    int x, y;

    // On vide la carte avant de générer
    for (x = 0; x < MAP_H; x++)
    {
        for (y = 0; y < MAP_W; y++)
        {
            carte[y][x] = 0;
        }
    }

    generer_safe_place();
    // generer_algue();
    // generer une map remplie à 5% de mur
    generer_mur_aleatoire(0.05);
}