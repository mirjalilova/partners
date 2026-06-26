"""Phone normalization shared by the owner form, the sign flow, and the bot."""
import re


def normalize_phone(value: str | None) -> str:
    """Keep digits only and return the last 9 (the Uzbek subscriber number).

    So +998901234567, 998901234567 and 901234567 all reduce to the same key.
    Returns "" when there are fewer than 9 digits (unusable for matching).
    """
    digits = re.sub(r"\D", "", value or "")
    return digits[-9:] if len(digits) >= 9 else ""
