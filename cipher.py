import json
import random
import sys

SHIFT_TO_WORD = {
    "1": "one",
    "2": "two",
    "3": "three",
    "4": "four",
    "5": "five",
    "6": "six",
    "7": "seven",
    "8": "eight",
    "9": "nine",
    "10": "ten",
}

WORD_TO_SHIFT = {word: num for num, word in SHIFT_TO_WORD.items()}

# Secret random shift used for the current message session (never shown to the user).
_current_shift = random.randint(1, 10)


def new_random_shift() -> None:
    """Pick a fresh secret shift between 1 and 10 for the next message."""
    global _current_shift
    _current_shift = random.randint(1, 10)


def encrypt_message(user: str) -> str:
    """Encrypt text using a randomly chosen shift between 1 and 10."""
    shift = _current_shift

    changed_number = ""
    for char in SHIFT_TO_WORD[str(shift)]:
        number_shift = ord(char) + 3
        changed_number += chr(number_shift)

    result = ""
    for char in user:
        if char.isupper():
            shifted_code = (ord(char) - ord("A") + shift) % 26 + ord("A")
            result += chr(shifted_code)
        elif char.islower():
            shifted_code = (ord(char) - ord("a") + shift) % 26 + ord("a")
            result += chr(shifted_code)
        else:
            result += char

    return changed_number + " " + result


def decrypt_message(input_text: str) -> str:
    """Decrypt text produced by encrypt_message."""
    outcome = _decrypt_internal(input_text)
    if not outcome["ok"]:
        raise ValueError(outcome["error"])
    return outcome["text"]


def _decrypt_internal(input_text: str) -> dict:
    """Decrypt text without exposing the shift number to the caller."""
    cleaned = input_text.lstrip()
    if not cleaned:
        return {"ok": True, "text": ""}

    if " " not in cleaned:
        return {
            "ok": False,
            "error": "Paste the full encrypted message (it starts with a short code followed by a space).",
        }

    parts = cleaned.split(" ", 1)
    changed_number = parts[0]
    user = parts[1]

    randint = ""
    for char in changed_number:
        number_shift = ord(char) - 3
        randint += chr(number_shift)

    if randint not in WORD_TO_SHIFT:
        return {
            "ok": False,
            "error": "This doesn't look like a valid encrypted message.",
        }

    shift = int(WORD_TO_SHIFT[randint])
    result = ""
    for char in user:
        if char.isupper():
            shifted_code = (ord(char) - ord("A") - shift) % 26 + ord("A")
            result += chr(shifted_code)
        elif char.islower():
            shifted_code = (ord(char) - ord("a") - shift) % 26 + ord("a")
            result += chr(shifted_code)
        else:
            result += char

    return {"ok": True, "text": result}


def run_json(mode: str, text: str) -> str:
    """Bridge helper called from JavaScript via Pyodide."""
    try:
        if mode == "encrypt":
            if text == "":
                new_random_shift()
                return json.dumps({"ok": True, "text": ""})
            return json.dumps({"ok": True, "text": encrypt_message(text)})
        if mode == "decrypt":
            return json.dumps(_decrypt_internal(text))
        return json.dumps({"ok": False, "error": f"Unknown mode: {mode}"})
    except Exception as exc:
        return json.dumps({"ok": False, "error": str(exc)})


if __name__ == "__main__" and "pyodide" not in sys.modules:
    choice = input("Encrypt or decrypt (press e for encrypting and d for decrypting)? ").strip().lower()
    if choice == "e":
        user = input("Enter text to be encrypted: ")
        new_random_shift()
        print(encrypt_message(user))
    elif choice == "d":
        input_text = input("Enter text to decrypt: ")
        outcome = _decrypt_internal(input_text)
        if outcome["ok"]:
            print(outcome["text"])
        else:
            print(outcome["error"])
