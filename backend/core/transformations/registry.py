"""Transformation registry for discovering and accessing transformations."""

from functools import lru_cache
from typing import Any

from .base import Transformation
from .string_ops import Split, Strip, RegexExtract, Replace, Substring
from .numeric_ops import ParseInt, ParseFloat, MapParseInt, MapParseFloat, Scale, Offset, Clamp, Round, AddVector, ScaleVector
from .struct_ops import ToDict, Pick, GetField, GetIndex, ParseJson, ToJson, Expression


class TransformRegistry:
    """Registry of all available transformations."""

    def __init__(self) -> None:
        self._transformations: dict[str, Transformation] = {}
        self._register_builtins()

    def _register_builtins(self) -> None:
        """Register all built-in transformations."""
        builtins = [
            # String operations
            Split(),
            Strip(),
            RegexExtract(),
            Replace(),
            Substring(),
            # Numeric operations
            ParseInt(),
            ParseFloat(),
            MapParseInt(),
            MapParseFloat(),
            Scale(),
            Offset(),
            Clamp(),
            Round(),
            AddVector(),
            ScaleVector(),
            # Structure operations
            ToDict(),
            Pick(),
            GetField(),
            GetIndex(),
            # JSON operations
            ParseJson(),
            ToJson(),
            # Advanced
            Expression(),
        ]

        for transform in builtins:
            self._transformations[transform.name] = transform

    def get(self, name: str) -> Transformation | None:
        """Get a transformation by name."""
        return self._transformations.get(name)

    def list_all(self) -> list[dict[str, Any]]:
        """List all available transformations with their metadata."""
        return [t.to_dict() for t in self._transformations.values()]

    def list_names(self) -> list[str]:
        """List all transformation names."""
        return list(self._transformations.keys())

    def register(self, transform: Transformation) -> None:
        """Register a custom transformation."""
        self._transformations[transform.name] = transform


@lru_cache(maxsize=1)
def get_registry() -> TransformRegistry:
    """Get the global transform registry (cached singleton)."""
    return TransformRegistry()
