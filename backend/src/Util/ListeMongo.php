<?php

namespace App\Util;

use MongoDB\BSON\ObjectId;
use MongoDB\BSON\Regex;
use Symfony\Component\DependencyInjection\Attribute\Exclude;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;

#[Exclude]
final class ListeMongo
{
    public readonly int $page;
    public readonly int $parPage;

    public function __construct(private readonly Request $request, private readonly string $ordreParDefaut = 'asc')
    {
        $this->page = max(1, min(1_000_000, $request->query->getInt('page', 1)));
        $this->parPage = max(1, min(100, $request->query->getInt('parPage', 20)));
    }

    public function texte(string $parametre): string
    {
        return trim($this->request->query->getString($parametre));
    }

    public function choix(string $parametre, array $valeurs): ?array
    {
        $texte = $this->texte($parametre);
        if ($texte === '') {
            return null;
        }

        $valeursRequises = array_map('trim', explode(',', $texte));
        if (array_diff($valeursRequises, $valeurs) !== []) {
            throw new BadRequestHttpException("Valeur de filtre invalide pour {$parametre}.");
        }

        return ['$in' => array_values(array_unique($valeursRequises))];
    }

    public function reference(string $parametre): ?ObjectId
    {
        $id = $this->texte($parametre);

        return $id === '' ? null : (Bson::objectId($id)
            ?? throw new BadRequestHttpException("Identifiant invalide pour {$parametre}."));
    }

    public function recherche(array $champs): array
    {
        $recherche = mb_substr($this->texte('q'), 0, 100);
        if ($recherche === '') {
            return [];
        }

        $regex = new Regex(preg_quote($recherche), 'i');

        return ['$or' => array_map(static fn (string $champ): array => [$champ => $regex], $champs)];
    }

    /** Mappe les clés autorisées vers les champs BSON, avec un départage stable. */
    public function tri(array $colonnes, string $defaut): array
    {
        $colonne = $colonnes[$this->texte('tri')] ?? $defaut;
        $ordre = $this->texte('ordre') ?: $this->ordreParDefaut;

        return [$colonne => $ordre === 'desc' ? -1 : 1, '_id' => 1];
    }

    public function decalage(): int
    {
        return ($this->page - 1) * $this->parPage;
    }

    public function reponse(array $items, int $total): array
    {
        return ['items' => $items, 'total' => $total, 'page' => $this->page, 'parPage' => $this->parPage];
    }
}
