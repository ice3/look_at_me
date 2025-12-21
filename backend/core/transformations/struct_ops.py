"""Structure manipulation transformations."""

import json
from dataclasses import dataclass, field
from typing import Any

from .base import Transformation, TransformationError, ParamSchema


@dataclass
class ToDict(Transformation):
    """Convert an array to a dictionary with specified keys."""

    name: str = field(default="to_dict", init=False)
    description: str = field(default="Convert an array to a dictionary using key names", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("keys", "array", "Key names for each array element", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        keys = params.get("keys", [])
        if not isinstance(keys, (list, tuple)):
            raise TransformationError(f"Keys must be an array, got {type(keys).__name__}", self.name)

        if len(keys) != len(data):
            raise TransformationError(
                f"Keys count ({len(keys)}) doesn't match data count ({len(data)})", self.name
            )

        return dict(zip(keys, data))


@dataclass
class Pick(Transformation):
    """Pick specific keys from a dictionary."""

    name: str = field(default="pick", init=False)
    description: str = field(default="Select specific keys from a dictionary", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("keys", "array", "Keys to pick", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(data, dict):
            raise TransformationError(f"Expected dictionary, got {type(data).__name__}", self.name)

        keys = params.get("keys", [])
        if not isinstance(keys, (list, tuple)):
            raise TransformationError(f"Keys must be an array, got {type(keys).__name__}", self.name)

        return {k: data[k] for k in keys if k in data}


@dataclass
class GetField(Transformation):
    """Get a single field from a dictionary."""

    name: str = field(default="get_field", init=False)
    description: str = field(default="Extract a single field from a dictionary", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("key", "string", "Key to extract", required=True),
            ParamSchema("default", "string", "Default value if key not found", required=False, default=None),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> Any:
        if not isinstance(data, dict):
            raise TransformationError(f"Expected dictionary, got {type(data).__name__}", self.name)

        key = params.get("key", "")
        default = params.get("default")

        if key not in data and default is None:
            raise TransformationError(f"Key '{key}' not found in dictionary", self.name)

        return data.get(key, default)


@dataclass
class GetIndex(Transformation):
    """Get an element from an array by index."""

    name: str = field(default="get_index", init=False)
    description: str = field(default="Extract an element from an array by index", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("index", "number", "Index to extract (0-based, negative counts from end)", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> Any:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        index = int(params.get("index", 0))

        try:
            return data[index]
        except IndexError as e:
            raise TransformationError(f"Index {index} out of range for array of length {len(data)}", self.name, e) from e


@dataclass
class ParseJson(Transformation):
    """Parse a JSON string into an object."""

    name: str = field(default="parse_json", init=False)
    description: str = field(default="Parse a JSON string into an object or array", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return []

    def transform(self, data: Any, params: dict[str, Any]) -> Any:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        try:
            return json.loads(data)
        except json.JSONDecodeError as e:
            raise TransformationError(f"Invalid JSON: {e}", self.name, e) from e


@dataclass
class ToJson(Transformation):
    """Convert an object to a JSON string."""

    name: str = field(default="to_json", init=False)
    description: str = field(default="Convert an object or array to a JSON string", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("indent", "number", "Indentation level (0 for compact)", required=False, default=0),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> str:
        indent = params.get("indent", 0)
        try:
            if indent and indent > 0:
                return json.dumps(data, indent=indent)
            return json.dumps(data)
        except (TypeError, ValueError) as e:
            raise TransformationError(f"Cannot convert to JSON: {e}", self.name, e) from e
