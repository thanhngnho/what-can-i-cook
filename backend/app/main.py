"""FastAPI API and same-origin delivery of the built React app."""
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

from .db import DEFAULT_DB, initialize, list_recipes
from .matcher import rank_recipes

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


class Recipe(BaseModel):
    id: int
    name: str
    category: str
    minutes: int
    equipment: Literal["No cook", "Microwave", "Stovetop", "Oven"]
    ingredients: list[str]
    steps: list[str]


class MatchRequest(BaseModel):
    ingredients: list[Annotated[str, StringConstraints(max_length=100)]] = Field(
        default_factory=list, max_length=150
    )


class RecipeMatch(Recipe):
    match_percentage: float
    matched_ingredients: list[str]
    missing_ingredients: list[str]


def create_app(db_path: Path = DEFAULT_DB, static_dir: Path | None = FRONTEND_DIST) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        initialize(db_path)
        yield

    app = FastAPI(title="What Can I Cook? @ Columbia Dorms", version="0.3.0", lifespan=lifespan)

    @app.get("/api/recipes", response_model=list[Recipe])
    @app.get("/recipes", response_model=list[Recipe], include_in_schema=False)
    def recipes():
        return list_recipes(db_path)

    @app.post("/api/recipes/match", response_model=list[RecipeMatch])
    @app.post("/recipes/match", response_model=list[RecipeMatch], include_in_schema=False)
    def match(request: MatchRequest):
        return rank_recipes(list_recipes(db_path), request.ingredients)

    @app.get("/api/health")
    def health():
        catalog = list_recipes(db_path)
        return {"status": "ok", "recipes": len(catalog),
                "ingredients": len({item for recipe in catalog for item in recipe["ingredients"]})}

    # Register API routes before the static mount. The browser contacts the
    # very same origin for its page, assets, and API (no CORS or remote URL).
    if static_dir is not None and (static_dir / "index.html").is_file():
        app.mount("/", StaticFiles(directory=static_dir, html=True), name="frontend")
    else:
        @app.get("/", include_in_schema=False)
        def not_built():
            return {"status": "API running", "message": "Build the frontend or run bash start.sh from the project root.",
                    "health": "/api/health", "docs": "/docs"}

    return app


app = create_app()
