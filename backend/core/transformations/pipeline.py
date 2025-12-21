"""Pipeline execution for chaining transformations."""

from dataclasses import dataclass
from typing import Any

from .base import Transformation, TransformationError
from .registry import TransformRegistry, get_registry


@dataclass
class TransformStep:
    """A single step in a transformation pipeline."""

    name: str
    params: dict[str, Any]

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "TransformStep":
        """Create a step from a dictionary."""
        return cls(
            name=data.get("name", ""),
            params=data.get("params", {}),
        )

    def to_dict(self) -> dict[str, Any]:
        """Convert to dictionary."""
        return {"name": self.name, "params": self.params}


@dataclass
class StepResult:
    """Result of executing a single transformation step."""

    step_name: str
    input_data: Any
    output_data: Any
    success: bool
    error: str | None = None


class TransformPipeline:
    """Execute a sequence of transformations."""

    def __init__(
        self,
        steps: list[TransformStep],
        registry: TransformRegistry | None = None,
    ) -> None:
        self.steps = steps
        self.registry = registry or get_registry()
        self._compiled: list[tuple[Transformation, dict[str, Any]]] | None = None

    @classmethod
    def from_dict(cls, data: dict[str, Any], registry: TransformRegistry | None = None) -> "TransformPipeline":
        """Create a pipeline from a dictionary.

        Expected format:
        {
            "steps": [
                {"name": "split", "params": {"separator": " "}},
                {"name": "map_parse_int", "params": {}},
            ]
        }
        """
        steps_data = data.get("steps", [])
        steps = [TransformStep.from_dict(s) for s in steps_data]
        return cls(steps, registry)

    def to_dict(self) -> dict[str, Any]:
        """Convert to dictionary."""
        return {"steps": [s.to_dict() for s in self.steps]}

    def validate(self) -> list[str]:
        """Validate the pipeline configuration.

        Returns:
            A list of error messages (empty if valid).
        """
        errors = []

        for i, step in enumerate(self.steps):
            transform = self.registry.get(step.name)
            if transform is None:
                errors.append(f"Step {i}: Unknown transformation '{step.name}'")
                continue

            param_errors = transform.validate_params(step.params)
            for error in param_errors:
                errors.append(f"Step {i} ({step.name}): {error}")

        return errors

    def compile(self) -> None:
        """Pre-compile the pipeline for faster execution."""
        self._compiled = []
        for step in self.steps:
            transform = self.registry.get(step.name)
            if transform is None:
                raise TransformationError(f"Unknown transformation '{step.name}'", "pipeline")
            self._compiled.append((transform, step.params))

    def execute(self, data: Any) -> Any:
        """Execute the pipeline on input data.

        Args:
            data: The input data to transform.

        Returns:
            The transformed data.

        Raises:
            TransformationError: If any step fails.
        """
        if not self.steps:
            return data

        # Compile if not already done
        if self._compiled is None:
            self.compile()

        result = data
        for transform, params in self._compiled:  # type: ignore
            result = transform.transform(result, params)

        return result

    def execute_with_trace(self, data: Any) -> tuple[Any, list[StepResult]]:
        """Execute the pipeline and return intermediate results.

        Useful for debugging and previewing transformations.

        Args:
            data: The input data to transform.

        Returns:
            A tuple of (final_result, list_of_step_results).
        """
        if not self.steps:
            return data, []

        results: list[StepResult] = []
        current = data

        for step in self.steps:
            transform = self.registry.get(step.name)
            if transform is None:
                result = StepResult(
                    step_name=step.name,
                    input_data=current,
                    output_data=None,
                    success=False,
                    error=f"Unknown transformation '{step.name}'",
                )
                results.append(result)
                break

            try:
                output = transform.transform(current, step.params)
                result = StepResult(
                    step_name=step.name,
                    input_data=current,
                    output_data=output,
                    success=True,
                )
                results.append(result)
                current = output
            except TransformationError as e:
                result = StepResult(
                    step_name=step.name,
                    input_data=current,
                    output_data=None,
                    success=False,
                    error=str(e),
                )
                results.append(result)
                break

        final = current if all(r.success for r in results) else None
        return final, results

    def __len__(self) -> int:
        return len(self.steps)

    def __bool__(self) -> bool:
        return len(self.steps) > 0
