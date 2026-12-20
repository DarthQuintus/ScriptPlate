#!/usr/bin/env python3
"""Build and sign the shortcut from its Cherri source.

    python3 build.py ScriptPlate.cherri

Steps:
1. Compile with Cherri (unsigned).
2. Unpack raw parameters: Cherri 2.4 turns dictionary literals in custom
   actions into the format of the "Dictionary" action. Health, file and
   "Run Shortcut" parameters have to stay plain dictionaries.
3. Fix numbers in Health filters: Cherri reads dictionary literals as JSON
   and writes every number as a decimal (4.0). iOS saves these filter values
   as whole numbers (4), and the "Weight" filter is not recognized otherwise
   (it falls back to "Steps, last 7 days").
4. Give the actions that pass data to Health and to other apps a UUID: Cherri
   only adds one if the output is used, and Shortcuts stores "Always Allow" by
   the UUID of the action.
5. Sign: on macOS with `shortcuts sign`, elsewhere with RoutineHub's
   signing service (HubSign, the same service Cherri uses on Linux).

Needs Cherri (https://cherrilang.org), Python 3 and curl.
"""

import json
import os
import plistlib
import subprocess
import sys
import tempfile
import uuid

HUBSIGN_URL = "https://hubsign.routinehub.services/sign"


# Parameters that Shortcuts expects as plain dictionaries
RAW_PARAMETERS = ("WFQuantitySampleQuantity", "WFContentItemFilter", "WFWorkflow", "WFFolder", "WFFile",
                  "WFTextActionText", "AppIntentDescriptor", "savedScript")


# Actions that ask for permission to share data
SHARING_ACTIONS = ("is.workflow.actions.health.quantity.log", "dk.simonbs.Scriptable.UnifiedRunScriptIntent",
                   "local.scriptx.mac.RunScriptIntent")


def unpack_item(item):
    """Unpack one entry of a dictionary or list. Numbers are stored as text with item type 3."""
    if not isinstance(item, dict) or "WFValue" not in item:
        return unpack(item)
    value = unpack(item["WFValue"])
    if item.get("WFItemType") == 3 and isinstance(value, str):
        return to_int(float(value))
    return value


def unpack(value):
    """Turn the format of the "Dictionary" action back into plain values, recursively."""
    if isinstance(value, list):
        return [unpack_item(v) for v in value]
    if not isinstance(value, dict):
        return value
    kind = value.get("WFSerializationType")
    if kind in ("WFDictionaryFieldValue", "WFArrayParameterState", "WFNumberSubstitutableState"):
        return unpack(value["Value"])
    if kind == "WFTextTokenString" and not value["Value"].get("attachmentsByRange"):
        return value["Value"]["string"]
    if "WFDictionaryFieldValueItems" in value:
        result = {unpack(i["WFKey"]): unpack_item(i) for i in value["WFDictionaryFieldValueItems"]}
        # Cherri would read "{0, 1}" as a variable, so the sources write "0, 1"
        if "attachmentsByRange" in result:
            ranges = result["attachmentsByRange"]
            result["attachmentsByRange"] = {k if k.startswith("{") else "{" + k + "}": v for k, v in ranges.items()}
        return result
    return {k: unpack(v) for k, v in value.items()}


def unpack_raw_parameters(shortcut):
    for action in shortcut["WFWorkflowActions"]:
        params = action.get("WFWorkflowActionParameters", {})
        for key in RAW_PARAMETERS:
            value = params.get(key)
            if isinstance(value, dict) and value.get("WFSerializationType") == "WFDictionaryFieldValue":
                params[key] = unpack(value)


def to_int(value):
    """Turn whole-number floats into ints, recursively."""
    if isinstance(value, dict):
        return {k: to_int(v) for k, v in value.items()}
    if isinstance(value, list):
        return [to_int(v) for v in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def fix_filters(shortcut):
    for action in shortcut["WFWorkflowActions"]:
        params = action.get("WFWorkflowActionParameters", {})
        if "WFContentItemFilter" in params:
            params["WFContentItemFilter"] = to_int(params["WFContentItemFilter"])


def add_uuids(shortcut):
    """The same UUIDs in every build, as long as the order of these actions stays the same."""
    counts = dict.fromkeys(SHARING_ACTIONS, 0)
    for action in shortcut["WFWorkflowActions"]:
        name = action["WFWorkflowActionIdentifier"]
        if name in counts:
            params = action.setdefault("WFWorkflowActionParameters", {})
            params.setdefault("UUID", str(uuid.uuid5(uuid.NAMESPACE_URL, f"ScriptPlate/{name}/{counts[name]}")).upper())
            counts[name] += 1


def sign(xml, name, out_path):
    if sys.platform == "darwin":
        with tempfile.TemporaryDirectory() as tmp:
            unsigned = os.path.join(tmp, "unsigned.shortcut")
            with open(unsigned, "wb") as f:
                f.write(xml)
            subprocess.run(["shortcuts", "sign", "-i", unsigned, "-o", out_path, "-m", "anyone"], check=True)
        return
    body = json.dumps({"shortcutName": name, "shortcut": xml.decode("utf-8")}).encode("utf-8")
    result = subprocess.run(
        ["curl", "-sS", "--fail-with-body", "-X", "POST", HUBSIGN_URL,
         "-H", "Content-Type: application/json", "--data-binary", "@-", "--max-time", "60"],
        input=body, capture_output=True,
    )
    signed = result.stdout
    if result.returncode != 0 or not signed.startswith(b"AEA1"):
        sys.exit("Signing failed: " + (result.stderr or signed[:200]).decode("utf-8", "replace"))
    with open(out_path, "wb") as f:
        f.write(signed)


def main():
    if len(sys.argv) != 2 or not sys.argv[1].endswith(".cherri"):
        sys.exit(__doc__)
    source = os.path.abspath(sys.argv[1])
    folder = os.path.dirname(source)
    name = os.path.basename(source)[: -len(".cherri")]
    unsigned = os.path.join(folder, name + "_unsigned.shortcut")

    subprocess.run(["cherri", source, "--skip-sign", "--no-ansi"], check=True, cwd=folder)
    try:
        with open(unsigned, "rb") as f:
            shortcut = plistlib.load(f)
    finally:
        if os.path.exists(unsigned):
            os.remove(unsigned)

    unpack_raw_parameters(shortcut)
    fix_filters(shortcut)
    add_uuids(shortcut)
    xml = plistlib.dumps(shortcut, fmt=plistlib.FMT_XML)
    out_path = os.path.join(folder, name + ".shortcut")
    sign(xml, name, out_path)
    print(f"Built {out_path}")


if __name__ == "__main__":
    main()
