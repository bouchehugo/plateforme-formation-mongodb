<?php

namespace App\Controller;

use App\Service\EtatPlateforme;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

final class HomeController extends AbstractController
{
    #[Route('/', name: 'accueil', methods: ['GET'])]
    public function index(EtatPlateforme $etatPlateforme): Response
    {
        return $this->render('accueil/index.html.twig', [
            'etat' => $etatPlateforme->lire(),
            'libelles' => EtatPlateforme::COLLECTIONS,
        ]);
    }
}
