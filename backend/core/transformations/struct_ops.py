"""Structure manipulation transformations."""

import json
from dataclasses import dataclass, field
from typing import Any

from .base import Transformation, TransformationError, ParamSchema


@dataclass
class ToDict(Transformation):
    """Convert an array to a dictionary with specified keys, optional offsets and scales."""

    name: str = field(default="to_dict", init=False)
    description: str = field(default="Convert an array to a dictionary using key names, with optional per-field offsets and scales", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("keys", "array", "Key names for each array element", required=True),
            ParamSchema("offsets", "array", "Offset to add to each element (optional)", required=False, default=None),
            ParamSchema("scales", "array", "Scale factor for each element (optional)", required=False, default=None),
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

        offsets = params.get("offsets")
        scales = params.get("scales")

        # Validate offsets length if provided
        if offsets is not None:
            if not isinstance(offsets, (list, tuple)):
                raise TransformationError(f"Offsets must be an array, got {type(offsets).__name__}", self.name)
            if len(offsets) != len(data):
                raise TransformationError(
                    f"Offsets count ({len(offsets)}) doesn't match data count ({len(data)})", self.name
                )

        # Validate scales length if provided
        if scales is not None:
            if not isinstance(scales, (list, tuple)):
                raise TransformationError(f"Scales must be an array, got {type(scales).__name__}", self.name)
            if len(scales) != len(data):
                raise TransformationError(
                    f"Scales count ({len(scales)}) doesn't match data count ({len(data)})", self.name
                )

        result = {}
        for i, (key, value) in enumerate(zip(keys, data)):
            try:
                v = float(value)
                # Apply scale first, then offset
                if scales is not None:
                    v = v * float(scales[i])
                if offsets is not None:
                    v = v + float(offsets[i])
                result[key] = v
            except (ValueError, TypeError):
                # If not numeric, just use the raw value
                result[key] = value

        return result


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


@dataclass
class Expression(Transformation):
    """Evaluate a Python expression on the data."""

    name: str = field(default="expression", init=False)
    description: str = field(default="Evaluate a Python expression. Use 'x' for input data, 'math' module available", init=False)

    # Safe builtins for expression evaluation
    SAFE_BUILTINS = {
        'abs': abs, 'min': min, 'max': max, 'sum': sum, 'len': len,
        'round': round, 'int': int, 'float': float, 'str': str,
        'list': list, 'dict': dict, 'tuple': tuple,
        'range': range, 'enumerate': enumerate, 'zip': zip,
        'map': map, 'filter': filter,
        'True': True, 'False': False, 'None': None,
    }

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("formula", "string", "Python expression using 'x' as input (e.g., 'x * 2', '[x[0] + 100, x[1] * 2]')", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> Any:
        import math

        formula = params.get("formula", "x")
        if not isinstance(formula, str):
            raise TransformationError(f"Formula must be a string, got {type(formula).__name__}", self.name)

        # Build safe globals
        safe_globals = {"__builtins__": self.SAFE_BUILTINS, "math": math, "x": data}

        try:
            result = eval(formula, safe_globals, {})
            return result
        except SyntaxError as e:
            raise TransformationError(f"Invalid expression syntax: {e}", self.name, e) from e
        except NameError as e:
            raise TransformationError(f"Unknown variable in expression: {e}", self.name, e) from e
        except Exception as e:
            raise TransformationError(f"Expression error: {e}", self.name, e) from e
