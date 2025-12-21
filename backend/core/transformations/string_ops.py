"""String manipulation transformations."""

import re
from dataclasses import dataclass, field
from typing import Any

from .base import Transformation, TransformationError, ParamSchema


@dataclass
class Split(Transformation):
    """Split a string into an array."""

    name: str = field(default="split", init=False)
    description: str = field(default="Split a string into an array using a separator", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("separator", "string", "The separator to split on", required=False, default=" "),
            ParamSchema("max_split", "number", "Maximum number of splits (-1 for unlimited)", required=False, default=-1),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> list[str]:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        separator = params.get("separator", " ")
        max_split = int(params.get("max_split", -1))

        if max_split < 0:
            return data.split(separator)
        return data.split(separator, max_split)


@dataclass
class Strip(Transformation):
    """Strip whitespace or specified characters from a string."""

    name: str = field(default="strip", init=False)
    description: str = field(default="Remove leading and trailing whitespace or characters", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("chars", "string", "Characters to strip (empty for whitespace)", required=False, default=""),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> str:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        chars = params.get("chars", "")
        if chars:
            return data.strip(chars)
        return data.strip()


@dataclass
class RegexExtract(Transformation):
    """Extract data using a regular expression."""

    name: str = field(default="regex_extract", init=False)
    description: str = field(default="Extract data using a regex pattern with capture groups", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("pattern", "string", "Regular expression pattern with groups", required=True),
            ParamSchema("group", "number", "Group number to extract (0 for all)", required=False, default=0),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> str | list[str]:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        pattern = params.get("pattern", "")
        group = int(params.get("group", 0))

        try:
            match = re.search(pattern, data)
            if not match:
                raise TransformationError(f"Pattern '{pattern}' did not match", self.name)

            if group == 0:
                # Return all groups as a list, or full match if no groups
                groups = match.groups()
                return list(groups) if groups else match.group(0)
            return match.group(group)
        except re.error as e:
            raise TransformationError(f"Invalid regex: {e}", self.name, e) from e


@dataclass
class Replace(Transformation):
    """Replace occurrences in a string."""

    name: str = field(default="replace", init=False)
    description: str = field(default="Replace occurrences of a pattern in a string", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("old", "string", "Pattern to replace", required=True),
            ParamSchema("new", "string", "Replacement string", required=True),
            ParamSchema("regex", "boolean", "Use regex matching", required=False, default=False),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> str:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        old = params.get("old", "")
        new = params.get("new", "")
        use_regex = params.get("regex", False)

        try:
            if use_regex:
                return re.sub(old, new, data)
            return data.replace(old, new)
        except re.error as e:
            raise TransformationError(f"Invalid regex: {e}", self.name, e) from e


@dataclass
class Substring(Transformation):
    """Extract a substring."""

    name: str = field(default="substring", init=False)
    description: str = field(default="Extract a portion of the string", init=False)

    @classmethod
    def get_params_schema(cls) -> list[ParamSchema]:
        return [
            ParamSchema("start", "number", "Start index (0-based)", required=False, default=0),
            ParamSchema("end", "number", "End index (exclusive, -1 for end)", required=False, default=-1),
        ]

    def transform(self, data: Any, params: dict[str, Any]) -> str:
        if not isinstance(data, str):
            raise TransformationError(f"Expected string, got {type(data).__name__}", self.name)

        start = int(params.get("start", 0))
        end = params.get("end", -1)

        if end == -1 or end is None:
            return data[start:]
        return data[start:int(end)]
