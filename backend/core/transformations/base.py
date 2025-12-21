"""Base transformation class and error types."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


class TransformationError(Exception):
    """Raised when a transformation fails."""

    def __init__(self, message: str, transformation_name: str, original_error: Exception | None = None):
        self.transformation_name = transformation_name
        self.original_error = original_error
        super().__init__(f"{transformation_name}: {message}")


@dataclass
class ParamSchema:
    """Schema definition for a transformation parameter."""

    name: str
    type: str  # "string", "number", "boolean", "array"
    description: str
    required: bool = True
    default: Any = None


@dataclass
class Transformation(ABC):
    """Abstract base class for all transformations."""

    # Class-level attributes to be overridden
    name: str = field(default="", init=False)
    description: str = field(default="", init=False)

    @classmethod
    @abstractmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        """Return the parameter schema for this transformation."""
        ...

    @abstractmethod
    def transform(self, data: Any, params: dict[str, Any]) -> Any:
        """Apply the transformation to the data.

        Args:
            data: The input data to transform.
            params: The parameters for this transformation.

        Returns:
            The transformed data.

        Raises:
            TransformationError: If the transformation fails.
        """
        ...

    def validate_params(self, params: dict[str, Any]) -> list[str]:
        """Validate the parameters against the schema.

        Returns:
            A list of validation error messages (empty if valid).
        """
        errors = []
        schema = self.get_params_schema()

        for param in schema:
            if param.required and param.name not in params:
                errors.append(f"Missing required parameter: {param.name}")
            elif param.name in params:
                value = params[param.name]
                if not self._check_type(value, param.type):
                    errors.append(f"Parameter '{param.name}' should be {param.type}, got {type(value).__name__}")

        return errors

    def _check_type(self, value: Any, expected_type: str) -> bool:
        """Check if a value matches the expected type."""
        type_map = {
            "string": str,
            "number": (int, float),
            "boolean": bool,
            "array": (list, tuple),
        }
        expected = type_map.get(expected_type)
        if expected is None:
            return True  # Unknown type, allow
        return isinstance(value, expected)

    def to_dict(self) -> dict[str, Any]:
        """Serialize the transformation metadata."""
        return {
            "name": self.name,
            "description": self.description,
            "params_schema": [
                {
                    "name": p.name,
                    "type": p.type,
                    "description": p.description,
                    "required": p.required,
                    "default": p.default,
                }
                for p in self.get_params_schema()
            ],
        }
