"""Pure ingredient matching; no database or HTTP dependencies."""
from collections.abc import Iterable
from fractions import Fraction


def normalize(value: str) -> str:
    """Normalize case and whitespace without guessing synonyms."""
    return " ".join(value.casefold().split())


def rank_recipes(recipes: Iterable[dict], ingredients: Iterable[str]) -> list[dict]:
    available = {normalize(item) for item in ingredients if normalize(item)}
    ranked = []
    for recipe in recipes:
        # A mapping preserves readable names while deduplicating required items.
        required = {normalize(item): item for item in recipe["ingredients"] if normalize(item)}
        have = required.keys() & available
        missing = required.keys() - available
        coverage = Fraction(len(have), len(required)) if required else Fraction(1)
        result = {
            **recipe,
            "matched_ingredients": [required[key] for key in sorted(have)],
            "missing_ingredients": [required[key] for key in sorted(missing)],
            "match_percentage": round(float(coverage) * 100, 1),
        }
        # Sort by exact ratio (not rounded display percentage), then missing
        # count, alphabetical recipe name, and ID for reproducible results.
        key = (-coverage, len(missing), recipe["name"].casefold(), recipe["id"])
        ranked.append((key, result))
    return [result for _, result in sorted(ranked, key=lambda pair: pair[0])]
