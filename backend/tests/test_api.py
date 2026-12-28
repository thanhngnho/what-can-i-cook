import sqlite3
from fastapi.testclient import TestClient
from app.main import create_app


def test_catalog_match_and_validation(tmp_path):
    with TestClient(create_app(tmp_path / "test.sqlite3")) as client:
        catalog = client.get("/recipes")
        assert catalog.status_code == 200
        assert len(catalog.json()) == 50
        assert len({i for r in catalog.json() for i in r["ingredients"]}) >= 50
        assert set(r["equipment"] for r in catalog.json()) == {"No cook", "Microwave", "Stovetop", "Oven"}
        response = client.post("/recipes/match", json={"ingredients": ["bread", "cheese", "butter"]})
        assert response.status_code == 200
        recipes = response.json()
        assert recipes[0]["name"] == "Grilled cheese"
        assert recipes[0]["match_percentage"] == 100
        assert len(recipes) == 50
        assert client.post("/recipes/match", json={"ingredients": 12}).status_code == 422


def test_persistence_and_no_duplicate_seeding(tmp_path):
    path = tmp_path / "catalog.sqlite3"
    for _ in range(2):
        with TestClient(create_app(path)) as client:
            assert len(client.get("/recipes").json()) == 50


def test_upgrade_existing_mvp_db(tmp_path):
    path = tmp_path / "old.sqlite3"
    with sqlite3.connect(path) as conn:
        conn.execute("""CREATE TABLE recipes (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
        minutes INTEGER NOT NULL, ingredients TEXT NOT NULL, steps TEXT NOT NULL)""")
        conn.execute("INSERT INTO recipes VALUES (1, 'Old recipe', 'Quick meals', 10, '[]', '[]')")
    with TestClient(create_app(path)) as client:
        recipes = client.get("/recipes").json()
        assert len(recipes) == 50
        assert next(r for r in recipes if r["id"] == 1)["name"] == "Egg fried rice"
        assert next(r for r in recipes if r["id"] == 50)["equipment"] == "No cook"


def test_same_origin_frontend_assets_and_api(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<html><title>Columbia dorms</title></html>")
    (dist / "images").mkdir()
    (dist / "images" / "example.webp").write_bytes(b"test-image")
    with TestClient(create_app(tmp_path / "test.sqlite3", static_dir=dist)) as client:
        assert client.get("/").status_code == 200
        assert "Columbia dorms" in client.get("/").text
        assert client.get("/images/example.webp").content == b"test-image"
        assert client.get("/api/health").json() == {"status": "ok", "recipes": 50, "ingredients": 88}
        assert client.get("/api/recipes").json() == client.get("/recipes").json()
        result = client.post("/api/recipes/match", json={"ingredients": ["bread", "cheese", "butter"]})
        assert result.status_code == 200
        assert result.json()[0]["name"] == "Grilled cheese"
        assert result.json()[0]["match_percentage"] == 100
        assert client.get("/api/nonexistent").status_code == 404


def test_api_only_mode_has_helpful_root(tmp_path):
    with TestClient(create_app(tmp_path / "test.sqlite3", static_dir=None)) as client:
        assert client.get("/").json()["status"] == "API running"
        assert client.get("/api/health").json()["status"] == "ok"
