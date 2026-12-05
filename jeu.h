#ifndef JEU_H
#define JEU_H

// On inclut la carte car la fonction de collision a besoin
// de connaître la grille, TILE_SIZE, etc.
#include "carte.h"
// ==========================================================================================
// >>> MODIF : include pour uint64_t (timer de la partie)
// ==========================================================================================
#include <stdint.h>
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

#define NB_BOTS 3 // NOUVEAU : On définit le nombre de poissons

// --- Variables du Joueur ---
extern int joueur_x;
extern int joueur_y;
extern int vitesse;
extern int move_haut;
extern int move_bas;
extern int move_gauche;
extern int move_droite;
extern int score;

// --- Variables des Bots (Maintenant en tableaux) ---
extern int bot_x[NB_BOTS];
extern int bot_y[NB_BOTS];
extern int bot_vx[NB_BOTS];
extern int bot_vy[NB_BOTS];
extern int vitesse_bot;
extern int bot_panique[NB_BOTS];
extern float bot_visibilite[NB_BOTS]; // 1.0 = visible, 0.0 = invisible

// ==========================================================================================
// >>> MODIF : variables + constante pour la partie de 3 minutes
// ==========================================================================================
#define DUREE_PARTIE_MS 90000 // 3 minutes

extern int jeu_actif;      // 1 = partie en cours, 0 = en attente / terminée
extern uint64_t temps_fin; // instant (en ms, mg_millis) où la partie se termine
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

// --- Prototypes des fonctions liées au jeu ---
int est_en_collision(char *user, int x, int y);
int calculer_distance(int x1, int y1, int x2, int y2);
void trouver_safe_place(int bot_grille_x, int bot_grille_y, int *cible_x, int *cible_y);
void algorithme_a_etoile(int start_x, int start_y, int dest_x, int dest_y, int bot_index); // NOUVEAU : On ajoute l'index du bot
void reapparaitre_bot(int i);                                                              // NOUVEAU : On précise quel bot doit réapparaître avec un index 'i'

// ==========================================================================================
// >>> MODIF : nouveau prototype
// ==========================================================================================
void demarrer_partie(void); // remet tout à zéro + nouvelle map
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

#endif // JEU_H