"""Transformation module for data parsing and manipulation."""

from .base import Transformation, TransformationError
from .registry import TransformRegistry, get_registry
from .pipeline import TransformPipeline
from .string_ops import Split, Strip, RegexExtract, Replace, Substring
from .numeric_ops import ParseInt, ParseFloat, MapParseInt, MapParseFloat, Scale, Offset, Clamp, Round
from .struct_ops import ToDict, Pick, GetField, GetIndex

__all__ = [
    # Base
    "Transformation",
    "TransformationError",
    # Registry
    "TransformRegistry",
    "get_registry",
    # Pipeline
    "TransformPipeline",
    # String ops
    "Split",
    "Strip",
    "RegexExtract",
    "Replace",
    "Substring",
    # Numeric ops
    "ParseInt",
    "ParseFloat",
    "MapParseInt",
    "MapParseFloat",
    "Scale",
    "Offset",
    "Clamp",
    "Round",
    # Struct ops
    "ToDict",
    "Pick",
    "GetField",
    "GetIndex",
]
