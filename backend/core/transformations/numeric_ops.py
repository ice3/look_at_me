"""Numeric transformations."""

from dataclasses import dataclass, field
from typing import Any

from .base import Transformation, TransformationError, ParamSchema


@dataclass
class ParseInt(Transformation):
    """Parse a string to an integer."""

    name: str = field(default="parse_int", init=False)
    description: str = field(default="Convert a string to an integer", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("base", "number", "Numeric base (2-36)", required=False, default=10),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> int:
        base = int(params.get("base", 10))
        try:
            if isinstance(data, str):
                return int(data.strip(), base)
            return int(data)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot parse '{data}' as integer", self.name, e) from e


@dataclass
class ParseFloat(Transformation):
    """Parse a string to a float."""

    name: str = field(default="parse_float", init=False)
    description: str = field(default="Convert a string to a floating-point number", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return []

    def transform(self, data: Any, params: dict[str, Any]) -> float:
        try:
            if isinstance(data, str):
                return float(data.strip())
            return float(data)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot parse '{data}' as float", self.name, e) from e


@dataclass
class MapParseInt(Transformation):
    """Apply parse_int to each element of an array."""

    name: str = field(default="map_parse_int", init=False)
    description: str = field(default="Convert each element of an array to an integer", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("base", "number", "Numeric base (2-36)", required=False, default=10),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> list[int]:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        base = int(params.get("base", 10))
        result = []
        for i, item in enumerate(data):
            try:
                if isinstance(item, str):
                    result.append(int(item.strip(), base))
                else:
                    result.append(int(item))
            except (ValueError, TypeError) as e:
                raise TransformationError(f"Cannot parse element {i} ('{item}') as integer", self.name, e) from e
        return result


@dataclass
class MapParseFloat(Transformation):
    """Apply parse_float to each element of an array."""

    name: str = field(default="map_parse_float", init=False)
    description: str = field(default="Convert each element of an array to a float", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return []

    def transform(self, data: Any, params: dict[str, Any]) -> list[float]:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        result = []
        for i, item in enumerate(data):
            try:
                if isinstance(item, str):
                    result.append(float(item.strip()))
                else:
                    result.append(float(item))
            except (ValueError, TypeError) as e:
                raise TransformationError(f"Cannot parse element {i} ('{item}') as float", self.name, e) from e
        return result


@dataclass
class Scale(Transformation):
    """Multiply a number by a factor."""

    name: str = field(default="scale", init=False)
    description: str = field(default="Multiply a number by a scaling factor", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("factor", "number", "Scaling factor", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> float:
        factor = params.get("factor", 1)
        try:
            return float(data) * float(factor)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot scale '{data}'", self.name, e) from e


@dataclass
class Offset(Transformation):
    """Add an offset to a number."""

    name: str = field(default="offset", init=False)
    description: str = field(default="Add an offset to a number", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("value", "number", "Offset value to add", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> float:
        offset = params.get("value", 0)
        try:
            return float(data) + float(offset)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot apply offset to '{data}'", self.name, e) from e


@dataclass
class Clamp(Transformation):
    """Clamp a number to a range."""

    name: str = field(default="clamp", init=False)
    description: str = field(default="Limit a number to a min/max range", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("min", "number", "Minimum value", required=False, default=None),
            ParamSchema("max", "number", "Maximum value", required=False, default=None),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> float:
        try:
            value = float(data)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot clamp '{data}'", self.name, e) from e

        min_val = params.get("min")
        max_val = params.get("max")

        if min_val is not None:
            value = max(value, float(min_val))
        if max_val is not None:
            value = min(value, float(max_val))

        return value


@dataclass
class Round(Transformation):
    """Round a number to a specified number of decimal places."""

    name: str = field(default="round", init=False)
    description: str = field(default="Round a number to N decimal places", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("decimals", "number", "Number of decimal places", required=False, default=0),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> float:
        decimals = int(params.get("decimals", 0))
        try:
            return round(float(data), decimals)
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot round '{data}'", self.name, e) from e


@dataclass
class AddVector(Transformation):
    """Add offsets element-wise to an array."""

    name: str = field(default="add_vector", init=False)
    description: str = field(default="Add offsets element-wise to an array (e.g., [1,2] + [10,20] = [11,22])", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("offsets", "array", "Offset values to add to each element", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> list[float]:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        offsets = params.get("offsets", [])
        if not isinstance(offsets, (list, tuple)):
            raise TransformationError(f"Offsets must be an array, got {type(offsets).__name__}", self.name)

        if len(offsets) != len(data):
            raise TransformationError(
                f"Offsets count ({len(offsets)}) doesn't match data count ({len(data)})", self.name
            )

        try:
            return [float(d) + float(o) for d, o in zip(data, offsets)]
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot add vectors: {e}", self.name, e) from e


@dataclass
class ScaleVector(Transformation):
    """Multiply factors element-wise to an array."""

    name: str = field(default="scale_vector", init=False)
    description: str = field(default="Multiply factors element-wise to an array (e.g., [1,2] * [10,20] = [10,40])", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("factors", "array", "Scale factors for each element", required=True),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> list[float]:
        if not isinstance(data, (list, tuple)):
            raise TransformationError(f"Expected array, got {type(data).__name__}", self.name)

        factors = params.get("factors", [])
        if not isinstance(factors, (list, tuple)):
            raise TransformationError(f"Factors must be an array, got {type(factors).__name__}", self.name)

        if len(factors) != len(data):
            raise TransformationError(
                f"Factors count ({len(factors)}) doesn't match data count ({len(data)})", self.name
            )

        try:
            return [float(d) * float(f) for d, f in zip(data, factors)]
        except (ValueError, TypeError) as e:
            raise TransformationError(f"Cannot scale vector: {e}", self.name, e) from e
