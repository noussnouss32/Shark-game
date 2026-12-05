#include "mongoose.h"
#include "jeu.h"
#include "carte.h"
#include "reseau.h"
#include <stdlib.h>
#include <time.h>
#include <stdio.h>
#include <math.h>

int main(void)
{
    // --- 1. Initialisation du Serveur et du Jeu ---
    struct mg_mgr gestionnaire;
    mg_mgr_init(&gestionnaire);
    mg_http_listen(&gestionnaire, "ws://localhost:8000", fonction_evenement, NULL);

    srand(time(NULL));

    // On crée les murs
    init_carte();

    uint64_t temps_precedent = mg_millis();
    uint64_t temps_precedent_bot = mg_millis();

    printf("Serveur demarre sur ws://localhost:8000\n");
    printf("En attente de joueurs...\n");

    // Initialisation de la visibilité des 3 bots
    for (int i = 0; i < NB_BOTS; i++)
    {
        bot_visibilite[i] = 1.0f;
    }

    // --- 2. La Boucle Principale ---
    for (;;)
    {
        mg_mgr_poll(&gestionnaire, 2);
        uint64_t temps_actuel = mg_millis();

        // LA BOUCLE DE JEU (60 FPS)
        if (temps_actuel - temps_precedent >= 16)
        {
            temps_precedent = temps_actuel;

// ==========================================================================================
// >>> MODIF : fin de partie quand les 3 minutes sont écoulées
// ==========================================================================================
            if (jeu_actif && temps_actuel >= temps_fin)
                jeu_actif = 0;
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================


            // On vérifie une seule fois par seconde s'il faut changer la direction aléatoire des bots calmes
            int changer_direction_bots = 0;
            if (temps_actuel - temps_precedent_bot >= 1000)
            {
                temps_precedent_bot = temps_actuel;
                changer_direction_bots = 1;
            }

// ==========================================================================================
// >>> MODIF : tout le gameplay (bots + joueur) ne tourne que si la partie est active (accolade fermée plus bas)
// ==========================================================================================
            if (jeu_actif)
            {
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================
            // --- GESTION DES 3 POISSONS ---
            for (int i = 0; i < NB_BOTS; i++)
            {

                // --- LOGIQUE DE VISIBILITÉ ---
                int gx = bot_x[i] / TILE_SIZE;
                int gy = bot_y[i] / TILE_SIZE;

                if (carte[gy][gx] == 2)
                {
                    if (bot_visibilite[i] > 0.0f)
                        bot_visibilite[i] -= 0.08f;
                }
                else
                {
                    if (bot_visibilite[i] < 1.0f)
                        bot_visibilite[i] += 0.05f;
                }
                if (bot_visibilite[i] < 0.0f)
                    bot_visibilite[i] = 0.0f;
                if (bot_visibilite[i] > 1.0f)
                    bot_visibilite[i] = 1.0f;

                // --- PANIQUE ---
                if (sqrt((joueur_x - bot_x[i]) * (joueur_x - bot_x[i]) + (joueur_y - bot_y[i]) * (joueur_y - bot_y[i])) <= 150)
                {
                    // Le bot panique
                    bot_panique[i] = 1;
                    int cx, cy;

                    trouver_safe_place(gx, gy, &cx, &cy);
                    algorithme_a_etoile(gx, gy, cx, cy, i); // On passe l'index 'i'

                    bot_x[i] += bot_vx[i];
                    bot_y[i] += bot_vy[i];
                }
                else
                {
                    // Le bot est calme
                    bot_panique[i] = 0;

                    // --- A. LE CERVEAU DU BOT ---
                    if (changer_direction_bots)
                    {
                        bot_vx[i] = (rand() % 5) - 2;
                        bot_vy[i] = (rand() % 5) - 2;
                    }

                    // --- B. LES JAMBES DU BOT ---
                    int bot_futur_x = bot_x[i] + bot_vx[i];
                    int bot_futur_y = bot_y[i] + bot_vy[i];

                    if (est_en_collision("bot", bot_futur_x, bot_y[i]) == 1)
                    {
                        bot_vx[i] = -bot_vx[i];
                    }
                    else
                    {
                        bot_x[i] = bot_futur_x;
                    }

                    if (est_en_collision("bot", bot_x[i], bot_futur_y) == 1)
                    {
                        bot_vy[i] = -bot_vy[i];
                    }
                    else
                    {
                        bot_y[i] = bot_futur_y;
                    }
                }

                // --- D. LOGIQUE DE CHASSE ---
                int case_joueur_x = joueur_x / TILE_SIZE;
                int case_joueur_y = joueur_y / TILE_SIZE;
                int case_bot_x = bot_x[i] / TILE_SIZE;
                int case_bot_y = bot_y[i] / TILE_SIZE;

                if (case_joueur_x == case_bot_x && case_joueur_y == case_bot_y)
                {
                    score++;
                    reapparaitre_bot(i); // On fait réapparaître SEULEMENT le poisson mangé
                }
            } // Fin de la boucle des 3 poissons

            // --- C. MOUVEMENT DU JOUEUR (avec Glissement) ---
            int futur_x = joueur_x;
            int futur_y = joueur_y;

            if (move_haut)
                futur_y -= vitesse;
            if (move_bas)
                futur_y += vitesse;
            if (move_gauche)
                futur_x -= vitesse;
            if (move_droite)
                futur_x += vitesse;

            if (est_en_collision("joueur", futur_x, joueur_y) == 0)
            {
                joueur_x = futur_x;
            }

            if (est_en_collision("joueur", joueur_x, futur_y) == 0)
            {
                joueur_y = futur_y;
            }

// ==========================================================================================
// >>> MODIF : fermeture du if (jeu_actif)
// ==========================================================================================
            } // fin du if (jeu_actif)
// ==========================================================================================
// <<< FIN MODIF
// ==========================================================================================

            // --- E. DIFFUSION CONTINUE ---
            for (struct mg_connection *c = gestionnaire.conns; c != NULL; c = c->next)
            {
                if (c->is_websocket)
                {
                    envoyer_etat_jeu(c);
                }
            }
        }
    }

    mg_mgr_free(&gestionnaire);
    return 0;
}