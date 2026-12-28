from app.matcher import rank_recipes


def recipe(id, name, ingredients):
    return {"id": id, "name": name, "ingredients": ingredients}


def test_complete_and_partial_matches():
    recipes = [recipe(2, "Toast", ["bread", "butter"]),
               recipe(1, "Eggs", ["eggs"])]
    result = rank_recipes(recipes, ["eggs", "bread"])
    assert [r["id"] for r in result] == [1, 2]
    assert result[0]["match_percentage"] == 100
    assert result[0]["missing_ingredients"] == []
    assert result[1]["match_percentage"] == 50
    assert result[1]["missing_ingredients"] == ["butter"]


def test_normalization_and_duplicate_ingredients():
    result = rank_recipes([recipe(1, "Rice", ["soy sauce", "rice", "Rice"])],
                          [" SOY  SAUCE ", "rice", "Rice", "unknown"])[0]
    assert result["match_percentage"] == 100
    assert len(result["matched_ingredients"]) == 2


def test_ties_missing_count_name_and_id():
    recipes = [recipe(4, "B", ["x", "y"]), recipe(3, "A", ["a", "b", "x", "y"]),
               recipe(2, "A", ["x", "y"]), recipe(1, "A", ["x", "y"])]
    assert [r["id"] for r in rank_recipes(recipes, ["x", "a"])] == [1, 2, 4, 3]


def test_empty_selection_and_unknown_ingredients():
    recipes = [recipe(1, "Soup", ["beans", "salt"])]
    for selection in ([], ["unrelated"]):
        matched = rank_recipes(recipes, selection)[0]
        assert matched["match_percentage"] == 0
        assert matched["missing_ingredients"] == ["beans", "salt"]


def test_empty_recipe_and_non_mutation():
    original = recipe(1, "Water", [])
    assert rank_recipes([original], [])[0]["match_percentage"] == 100
    assert original == {"id": 1, "name": "Water", "ingredients": []}


def test_exact_ratio_before_rounded_display():
    recipes = [recipe(1, "A", [str(i) for i in range(1000)]),
               recipe(2, "B", [str(i) for i in range(999)])]
    result = rank_recipes(recipes, [str(i) for i in range(100)])
    assert [r["id"] for r in result] == [2, 1]
    assert result[0]["match_percentage"] == result[1]["match_percentage"] == 10.0
