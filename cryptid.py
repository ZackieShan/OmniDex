"""Cryptid Corner: Professor Sasquatch writes up a child's discovery.

A child draws a creature nobody has ever seen, and tells the professor where and when it was
spotted, what it was doing, and some words for the story: describing words, doing words and
thing words, as in a game of fill-in-the-blanks. Here those become a short, silly story in the
professor's own words, which the page then reads aloud.

The story is written by a small language model when the box runs one (the setting
``cryptid_model``, on the model server at ``voice_engine_url``). It is for small children, so
the model is told what kind of story it may write, and what it writes is LOOKED AT HERE before
anybody hears it: too long, too short, a word on the list of what is not for this game, the
creature's name or the child's words missing, or something that is not a story at all, and the
professor reads from his own book instead. The book is used too when there is no model, or it
does not answer in time. Either way the child's words are in the story.

The running joke (he is Professor Sasquatch, no relation, definitely not Bigfoot, simply
big-boned) is in lines made here, around the story, so it never depends on the model.

Nothing the child chose is used as it was sent: places, times and doings are looked up in the
game's own lists, and a word a child typed is kept only when it is a plain word that is not on
the list of what is not for this game.

Nothing here is logged but where a story came from and how long it took: never a child's name,
never a story.
"""

from __future__ import annotations

import json
import logging
import math
import random
import re
import threading
import time
import unicodedata
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)

DEADLINE = 40.0               # seconds for a story from the model, a cold one's loading included
SECOND_TRY = 20.0             # a second try only when at least this much of the deadline is left
TOKENS = 360
WARMTH = 0.9
NAME_MOST, CHILD_MOST, LETTERS_MOST, WORDS_MOST = 40, 24, 16, 2
SENTENCES = (4, 10)           # how many sentences a story may have
STORY_WORDS = (40, 170)       # how many words
SENTENCE_MOST = 200           # characters in one sentence (a line the voice says in one go)
NOTE_WORDS = 7
WARM_EVERY = 240.0            # seconds between two warm-ups of the model
NOBODY = "my young assistant"


def _entries(rows: List[Tuple[str, ...]], fields: Tuple[str, ...]) -> List[Dict[str, str]]:
    return [dict(zip(fields, row)) for row in rows]


# ---- what the page offers ------------------------------------------------------------------------
# Where, when and what: the button's words, its picture, and how the story says it.
PLACES = _entries([
    ("forest", "A forest", "🌲", "deep in the forest"),
    ("swamp", "A swamp", "🐸", "in the squelchy swamp"),
    ("mountain", "A mountain", "⛰️", "high up on a snowy mountain"),
    ("beach", "The beach", "🏖️", "on the sandy beach"),
    ("lake", "A lake", "🛶", "down by the lake"),
    ("backyard", "The backyard", "🏡", "at the bottom of the backyard"),
    ("school", "School", "🏫", "behind the school"),
    ("store", "The grocery store", "🛒", "in the cereal aisle of the grocery store"),
    ("library", "The library", "📚", "in a quiet corner of the library"),
    ("bathtub", "The bathtub", "🛁", "in the bathtub"),
    ("moon", "The moon", "🌕", "on the moon"),
    ("zoo", "The zoo", "🦁", "next to the penguins at the zoo"),
    ("desert", "A desert", "🏜️", "in the middle of a sandy desert"),
    ("jungle", "The jungle", "🦜", "deep in the steamy jungle"),
    ("farm", "The farm", "🚜", "behind the big red barn on the farm"),
    ("fair", "The fair", "🎡", "beside the Ferris wheel at the fair"),
    ("castle", "A castle", "🏰", "outside an old castle with a moat"),
    ("sea", "Under the sea", "🐠", "at the bottom of the sea"),
    ("northpole", "The North Pole", "⛄", "at the North Pole"),
    ("treehouse", "A treehouse", "🌳", "up in a treehouse"),
    ("kitchen", "The kitchen", "🍳", "next to the fridge in the kitchen"),
    ("spaceship", "A spaceship", "🚀", "on board a shiny spaceship"),
    ("ship", "A sailing ship", "⛵", "on the deck of a tall sailing ship"),
    ("airport", "The airport", "🛫", "beside the runway at the airport"),
], ("key", "label", "emoji", "says"))

TIMES = _entries([
    ("sunrise", "At sunrise", "🌅", "just as the sun came up"),
    ("breakfast", "At breakfast", "🥣", "at breakfast time"),
    ("lunch", "At lunchtime", "🥪", "at lunchtime"),
    ("afternoon", "One afternoon", "☀️", "one sunny afternoon"),
    ("sunset", "At sunset", "🌇", "as the sun went down"),
    ("bedtime", "At bedtime", "🧸", "at bedtime"),
    ("midnight", "At midnight", "🌙", "at the stroke of midnight"),
    ("rainy", "On a rainy day", "☔", "on a very rainy Tuesday"),
    ("snowy", "On a snowy day", "❄️", "on a snowy morning"),
    ("windy", "On a windy day", "🌬️", "on a very windy day"),
    ("foggy", "On a foggy morning", "🌫️", "on a foggy morning"),
    ("starry", "On a starry night", "🌠", "under a sky full of stars"),
    ("autumn", "In autumn", "🍂", "one crisp autumn day"),
    ("spring", "In springtime", "🌸", "on a fine spring morning"),
    ("summer", "On a hot summer day", "🌞", "on the hottest day of the summer"),
    ("rainbow", "After the rain", "🌈", "just after the rain, under a rainbow"),
    ("teatime", "At teatime", "☕", "at four o'clock, which is teatime"),
    ("eclipse", "During an eclipse", "🌑", "during an eclipse of the sun"),
    ("aurora", "Under the northern lights", "🌌", "under the dancing northern lights"),
], ("key", "label", "emoji", "says"))

# `move`: how the drawing moves in the photographs (one of the drawing game's ways of moving, or
# "sleep", which the page draws itself)
DOINGS = _entries([
    ("dancing", "Dancing", "💃", "dancing a jig", "dance"),
    ("spaghetti", "Eating spaghetti", "🍝", "slurping a big bowl of spaghetti", "wiggle"),
    ("juggling", "Juggling", "🤹", "juggling three oranges", "bounce"),
    ("sleeping", "Sleeping", "😴", "fast asleep and snoring", "sleep"),
    ("singing", "Singing", "🎤", "singing at the top of its voice", "shine"),
    ("skateboarding", "Skateboarding", "🛹", "riding a skateboard", "zoom"),
    ("bubblebath", "Having a bubble bath", "🫧", "having a bubble bath", "float"),
    ("reading", "Reading a book", "📖", "reading a very small book", "sway"),
    ("baking", "Baking a cake", "🎂", "baking a birthday cake", "hop"),
    ("kite", "Flying a kite", "🪁", "flying a kite", "fly"),
    ("swimming", "Swimming", "🏊", "doing the backstroke", "swim"),
    ("hideseek", "Playing hide-and-seek", "🙈", "playing hide-and-seek, very badly", "trot"),
    ("drums", "Playing the drums", "🥁", "playing the drums very loudly", "stomp"),
    ("painting", "Painting a picture", "🎨", "painting a beautiful picture", "sway"),
    ("icecream", "Eating ice cream", "🍦", "licking an enormous ice cream", "wiggle"),
    ("yoga", "Doing yoga", "🧘", "doing yoga on a little mat", "float"),
    ("fishing", "Going fishing", "🎣", "fishing with a very small rod", "sway"),
    ("knitting", "Knitting a scarf", "🧶", "knitting the longest scarf in the world", "wiggle"),
    ("magic", "Doing magic tricks", "🪄", "doing magic tricks with a top hat", "shine"),
    ("picnic", "Having a picnic", "🧺", "having a picnic on a checked blanket", "bounce"),
    ("skating", "Roller skating", "🛼", "roller skating round and round", "drive"),
    ("ball", "Kicking a ball", "⚽", "kicking a ball about", "trot"),
    ("surfing", "Surfing", "🏄", "surfing on a giant wave", "sway"),
    ("photos", "Taking photos", "📷", "taking photographs with a tiny camera", "hop"),
], ("key", "label", "emoji", "says", "move"))

# The words for the blanks: [word, its picture, tier]. Tier 1 is for every level, 2 from level 7,
# 3 from level 10. Verbs are as they go after "to"; nouns are one thing, after "a" or "an".
# A word with no picture a small child can read it from is left out (juggle, hiccup, wobble,
# tumble and skip among the verbs; clumsy; sandwich, pillow and kettle): every picture in this
# file is used once, so that a child who cannot read yet never sees one picture mean two words.
# Pictures that look alike are kept apart too (one star, one musical note, one chick), and every
# picture is one an older tablet can draw (nothing newer than the emoji of 2021). A verb that
# changes in the past ("swam", "dug", "swung") is left out: the check finds a child's word in a
# story by its regular forms.
WORDS: Dict[str, List[Dict[str, Any]]] = {
    "adjective": _entries([
        ("fluffy", "☁️", 1), ("sparkly", "✨", 1), ("wobbly", "🍮", 1), ("grumpy", "😠", 1), ("giggly", "😆", 1),
        ("enormous", "🐘", 1), ("tiny", "🐜", 1), ("stinky", "🦨", 1), ("sleepy", "🥱", 1), ("bouncy", "🏀", 1),
        ("stripy", "🦓", 1), ("spotty", "🐞", 1), ("shiny", "💎", 1), ("slimy", "🐌", 1), ("squeaky", "🐭", 1),
        ("hairy", "🦍", 1), ("spiky", "🦔", 1), ("muddy", "🐷", 1), ("cuddly", "🐨", 1), ("happy", "😀", 1),
        ("tall", "🦒", 1), ("sticky", "🍯", 1), ("bumpy", "🐊", 1), ("furry", "🐻", 1), ("prickly", "🌵", 1),
        ("puffy", "🐡", 1), ("curly", "➰", 1), ("lumpy", "🥔", 1), ("speedy", "🏎️", 1), ("slow", "🐢", 1),
        ("quiet", "🔇", 1), ("red", "🔴", 1), ("blue", "🔵", 1), ("green", "🟢", 1), ("purple", "🟣", 1),
        ("yellow", "🟡", 1),
        ("polite", "🎩", 2), ("sneaky", "🥷", 2), ("fancy", "👑", 2), ("gigantic", "🦕", 2), ("ticklish", "🪶", 2),
        ("crunchy", "🥕", 2), ("fuzzy", "🐥", 2), ("glittery", "🌟", 2), ("chilly", "🥶", 2), ("soggy", "🧽", 2),
        ("noisy", "📢", 2), ("spicy", "🌶️", 2), ("golden", "🥇", 2), ("toothy", "🦷", 2), ("dizzy", "💫", 2),
        ("crispy", "🍟", 2), ("shy", "🫣", 2), ("brave", "🦸", 2), ("clever", "🦉", 2), ("curious", "🤔", 2),
        ("woolly", "🐑", 2), ("fizzy", "🥤", 2), ("icy", "🧊", 2), ("shaggy", "🦬", 2), ("rocky", "🪨", 2),
        ("leafy", "🍃", 2), ("bright", "💡", 2), ("lazy", "🦥", 2), ("musical", "🎼", 2),
        ("magnificent", "🏆", 3), ("mischievous", "😜", 3), ("peculiar", "🧐", 3), ("ridiculous", "🤪", 3),
        ("colossal", "🗿", 3), ("dazzling", "🎆", 3), ("scrumptious", "😋", 3), ("flamboyant", "🦚", 3),
        ("bewildered", "😕", 3), ("elegant", "🦢", 3), ("gargantuan", "🗻", 3), ("enchanted", "🧚", 3),
        ("extraordinary", "🎪", 3), ("whimsical", "🎠", 3), ("minuscule", "🤏", 3), ("luminous", "🎇", 3),
        ("boisterous", "🥳", 3), ("dapper", "🤵", 3), ("ravenous", "🍽️", 3), ("majestic", "🦅", 3),
        ("jubilant", "🎊", 3), ("nocturnal", "🦇", 3), ("aquatic", "🐬", 3), ("prehistoric", "🦖", 3),
        ("glamorous", "💄", 3), ("iridescent", "💿", 3),
    ], ("word", "emoji", "tier")),
    "verb": _entries([
        ("hop", "🦘", 1), ("wiggle", "🐛", 1), ("sneeze", "🤧", 1), ("giggle", "🤭", 1), ("twirl", "🌀", 1),
        ("splash", "💦", 1), ("snore", "💤", 1), ("dance", "🕺", 1), ("sing", "🎶", 1), ("jump", "🐇", 1),
        ("clap", "👏", 1), ("wave", "👋", 1), ("climb", "🧗", 1), ("paint", "🖌️", 1), ("bake", "🍞", 1),
        ("kick", "🦵", 1), ("hug", "🫂", 1), ("wink", "😉", 1), ("knock", "🚪", 1), ("peek", "👀", 1),
        ("chat", "💬", 1), ("pop", "💥", 1), ("munch", "🌽", 1), ("point", "👉", 1), ("bark", "🐕", 1),
        ("moo", "🐄", 1), ("buzz", "🐝", 1), ("wash", "🧼", 1), ("jog", "🏃", 1), ("ski", "⛷️", 1),
        ("tiptoe", "🦶", 2), ("gallop", "🐎", 2), ("cartwheel", "🤸", 2), ("whistle", "😗", 2), ("sniff", "👃", 2),
        ("flutter", "🦋", 2), ("nibble", "🧀", 2), ("sew", "🪡", 2), ("whisper", "🤫", 2), ("purr", "🐱", 2),
        ("slurp", "🍜", 2), ("doodle", "✏️", 2), ("scribble", "✍️", 2), ("toddle", "👶", 2), ("scuttle", "🦀", 2),
        ("slither", "🐍", 2), ("wade", "🦩", 2),
        ("somersault", "🙃", 3), ("waddle", "🐧", 3), ("gobble", "🦃", 3), ("scamper", "🐿️", 3),
        ("pirouette", "🩰", 3), ("bamboozle", "🃏", 3), ("yodel", "🏔️", 3), ("zigzag", "⚡", 3),
        ("prance", "🦌", 3), ("skedaddle", "💨", 3), ("meander", "🏞️", 3), ("tinker", "🔧", 3), ("ponder", "💭", 3),
        ("rummage", "🧳", 3), ("serenade", "🪕", 3), ("burrow", "🦡", 3), ("investigate", "🔍", 3),
        ("levitate", "🛸", 3), ("celebrate", "🎉", 3),
    ], ("word", "emoji", "tier")),
    "noun": _entries([
        ("sock", "🧦", 1), ("banana", "🍌", 1), ("teapot", "🫖", 1), ("umbrella", "☂️", 1), ("pancake", "🥞", 1),
        ("rubber duck", "🦆", 1), ("cupcake", "🧁", 1), ("balloon", "🎈", 1), ("cookie", "🍪", 1), ("boot", "👢", 1),
        ("spoon", "🥄", 1), ("pizza", "🍕", 1), ("hat", "👒", 1), ("bucket", "🪣", 1), ("apple", "🍎", 1),
        ("egg", "🥚", 1), ("key", "🔑", 1), ("bell", "🔔", 1), ("crayon", "🖍️", 1), ("mushroom", "🍄", 1),
        ("shell", "🐚", 1), ("robot", "🤖", 1), ("car", "🚗", 1), ("tent", "⛺", 1), ("glove", "🧤", 1),
        ("gift", "🎁", 1), ("waffle", "🧇", 1), ("pineapple", "🍍", 1), ("unicorn", "🦄", 1), ("octopus", "🐙", 1),
        ("goat", "🐐", 1), ("panda", "🐼", 1), ("monkey", "🐒", 1), ("fox", "🦊", 1), ("train", "🚂", 1),
        ("trumpet", "🎺", 2), ("bicycle", "🚲", 2), ("telescope", "🔭", 2), ("jellybean", "🍬", 2),
        ("toothbrush", "🪥", 2), ("backpack", "🎒", 2), ("lollipop", "🍭", 2), ("popcorn", "🍿", 2),
        ("scooter", "🛴", 2), ("lizard", "🦎", 2), ("llama", "🦙", 2), ("raccoon", "🦝", 2), ("otter", "🦦", 2),
        ("hippo", "🦛", 2), ("camel", "🐫", 2), ("dragon", "🐉", 2), ("croissant", "🥐", 2), ("coconut", "🥥", 2),
        ("broccoli", "🥦", 2), ("guitar", "🎸", 2), ("ladder", "🪜", 2), ("flashlight", "🔦", 2),
        ("snorkel", "🤿", 2), ("helicopter", "🚁", 2), ("yo-yo", "🪀", 2),
        ("accordion", "🪗", 3), ("saxophone", "🎷", 3), ("parachute", "🪂", 3), ("microscope", "🔬", 3),
        ("boomerang", "🪃", 3), ("magnet", "🧲", 3), ("compass", "🧭", 3), ("hourglass", "⌛", 3),
        ("comet", "☄️", 3), ("planet", "🪐", 3), ("satellite", "🛰️", 3), ("mammoth", "🦣", 3), ("anchor", "⚓", 3),
        ("avocado", "🥑", 3), ("telephone", "☎️", 3), ("envelope", "✉️", 3), ("lobster", "🦞", 3),
        ("piñata", "🪅", 3), ("thermometer", "🌡️", 3), ("stethoscope", "🩺", 3),
    ], ("word", "emoji", "tier")),
}
KINDS = ("adjective", "verb", "noun")
SAYS_KIND = {"adjective": "Describing words", "verb": "Doing words", "noun": "Thing words"}

_PLACE = {p["key"]: p for p in PLACES}
_TIME = {t["key"]: t for t in TIMES}
_DOING = {d["key"]: d for d in DOINGS}
_LISTED = {kind: {w["word"] for w in WORDS[kind]} for kind in KINDS}


def menu() -> Dict[str, Any]:
    """What the page offers, as it gets it."""
    return {"places": PLACES, "times": TIMES, "doings": DOINGS, "words": WORDS,
            "most": {"name": NAME_MOST, "child": CHILD_MOST, "letters": LETTERS_MOST, "words": WORDS_MOST}}


# ---- what is not for this game ------------------------------------------------------------------
# A story for small children must not have these in it, in any form listed. Whole words only, so
# that "hello", "butter", "father", "skill" and "grape" stay what they are.
BLOCKED_WORDS = frozenset("""
kill kills killed killing killer murder murdered murderer die dies died dying dead death deaths deadly
blood bloody bleed bleeding gore scary scarier scariest scare scared scares scaring frighten frightened
frightening afraid fear fears feared fearful terror terrified terrifying horror horrible horrified
horrifying nightmare nightmares scream screamed screaming screams shriek shrieked attack attacks
attacked attacking hurt hurts hurting injured injury wound wounded pain painful weapon weapons gun guns
shoot shooting shotgun knife knives sword swords dagger bomb bombs explode exploded evil demon demons
devil devils hell damn damned stupid idiot idiots dumb hate hates hated hating ugly fat poop poopy pee
butt butts fart farts farted farting farty naked sexy sex drunk beer wine alcohol cigarette cigarettes
zombie zombies vampire vampires skeleton skeletons skull skulls coffin coffins grave graves graveyard
corpse poison poisonous poisoned chased trap trapped cage caged creepy spooky darkness devour devoured
devouring drown drowned drowning kidnap kidnapped hunter hunters hunted loser losers freak freaks god
crap suck sucks sucked shut ass asshole bastard bitch bitches piss pissed dick cock pussy whore slut
rape raped fuck fucking shit shitty cunt twat wank bloodthirsty monstrous gruesome sinister wicked
""".split())
BLOCKED_PHRASES = ("as an ai", "language model", "i cannot", "i can't", "i'm sorry", "i am sorry", "sorry, but",
                   "was eaten", "were eaten", "got eaten", "swallowed whole", "oh my god", "shut up")
# never innocent inside a longer word (a child typing "poopyhead" is not let off on a technicality)
BLOCKED_INSIDE = ("fuck", "shit", "bitch", "poop", "piss", "slut", "whore", "cunt", "twat", "wank", "porn",
                  "penis", "vagina", "boob", "nigg", "faggot", "dildo", "murder", "suicide", "nazi")

_TOKEN = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*", re.UNICODE)


# innocent as they stand, though a word in them is on the list ("we laughed until our tummies hurt")
INNOCENT = re.compile(r"\b(?:tumm(?:y|ies)|sides|bell(?:y|ies)|cheeks|faces)\s+hurt\b"
                      # three of the professor's friends are called by their real names (cryptidfriends.js)
                      r"|\b(?:jersey\s+devil|dover\s+demon|mongolian\s+death\s+worm)s?\b")


def _blocked(text: str, inside: bool = True) -> bool:
    low = INNOCENT.sub(" ", text.lower().replace("’", "'"))
    if any(phrase in low for phrase in BLOCKED_PHRASES):
        return True
    for token in _TOKEN.findall(low):
        if token in BLOCKED_WORDS or token.split("'")[0] in BLOCKED_WORDS:
            return True
        if inside and any(root in token for root in BLOCKED_INSIDE):
            return True
    return False


# ---- what a child typed --------------------------------------------------------------------------
_TYPED = re.compile(r"^[^\W\d_]+(?:['’\-][^\W\d_]+)*(?: [^\W\d_]+(?:['’\-][^\W\d_]+)*)?$", re.UNICODE)


def typed_word(text: Any) -> str:
    """A word a child typed, as the story will use it, or '' when it cannot be used: letters
    (any alphabet) with a hyphen or an apostrophe inside, at most two words, 2 to 16 letters,
    nothing on the list of what is not for this game."""
    if not isinstance(text, str):
        return ""
    word = " ".join(unicodedata.normalize("NFC", text).split()).lower().replace("’", "'")
    if not word or not _TYPED.match(word):
        return ""
    letters = sum(1 for ch in word if ch.isalpha())
    if not 2 <= letters <= LETTERS_MOST:
        return ""
    return "" if _blocked(word) else word


_NAME = re.compile(r"^[^\W\d_][^\W\d_ '’\-]*(?:[ '’\-]+[^\W\d_]+)*$", re.UNICODE)
_CHILD = re.compile(r"^[\w][\w .'’\-]*$", re.UNICODE)


def creature_name(text: Any) -> str:
    """The creature's name as given ("the Fluffy Sockasaurus", "Sir Wobbles"), tidied, or ''."""
    if not isinstance(text, str):
        return ""
    name = " ".join(unicodedata.normalize("NFC", text).split()).replace("’", "'")
    if not 3 <= len(name) <= NAME_MOST or not _NAME.match(name) or _blocked(name):
        return ""
    return name


GENERIC = ("guest",)          # the page's own label for nobody in particular


def _child(text: Any) -> str:
    """The child's name as the story says it, or '' (then: my young assistant)."""
    if not isinstance(text, str):
        return ""
    name = " ".join(unicodedata.normalize("NFC", text).split())
    if not 1 <= len(name) <= CHILD_MOST or not _CHILD.match(name) or _blocked(name) or name.lower() in GENERIC:
        return ""
    return name


def _core(name: str) -> str:
    """A creature's name without the "the" in front of it."""
    return re.sub(r"^the\s+", "", name.strip(), flags=re.IGNORECASE)


def _made_name(adjective: str, noun: str) -> str:
    """A name when the child's could not be used: the Fluffy Sockasaurus."""
    stem = re.sub(r"[^a-z]", "", noun.lower()) or "snorkel"
    stem = stem[:-1] if stem[-1] in "aeiou" else stem
    return "the " + adjective.split()[0].capitalize() + " " + stem.capitalize() + "asaurus"


def answers(body: Any, rng: Optional[random.Random] = None) -> Optional[Dict[str, Any]]:
    """The page's request, checked: None when it is not one. A word a child typed that cannot
    be used is swapped for one of the game's own, and so is a name (``swapped`` says which);
    a kind with one word gets a second, one of the game's own that is not used already."""
    if not isinstance(body, dict):
        return None
    place, when, doing = _PLACE.get(body.get("place")), _TIME.get(body.get("when")), _DOING.get(body.get("doing"))
    words = body.get("words")
    if not (place and when and doing and isinstance(words, dict)):
        return None
    pick = rng or random
    chosen: Dict[str, List[str]] = {}
    own: List[str] = []
    swapped: List[str] = []
    for kind in KINDS:
        given = words.get(kind)
        if not isinstance(given, list) or not 1 <= len(given) <= WORDS_MOST or not all(isinstance(w, str) for w in given):
            return None
        kept: List[str] = []
        for raw in given:
            word = raw.strip().lower()
            if word not in _LISTED[kind]:
                word = typed_word(raw)
            if not word:
                swapped.append(kind)
                continue
            if word not in kept:
                kept.append(word)
        own.extend(kept)
        free = [w["word"] for w in WORDS[kind] if w["tier"] == 1 and w["word"] not in kept]
        while len(kept) < WORDS_MOST:
            kept.append(pick.choice(free))
            free.remove(kept[-1])
        chosen[kind] = kept
    name = creature_name(body.get("name"))
    if not name:
        swapped.append("name")
        name = _made_name(chosen["adjective"][0], chosen["noun"][0])
    try:
        level = max(3, min(14, int(body.get("level"))))
    except (TypeError, ValueError):
        level = 8
    return {"child": _child(body.get("child")) or NOBODY, "level": level, "place": place["key"], "when": when["key"],
            "doing": doing["key"], "words": chosen, "own": own, "name": name, "swapped": swapped}


# ---- how a word goes into a sentence -------------------------------------------------------------
_AN_EXCEPT = ("uni", "use", "usu", "eu", "one", "once", "ukulele", "uk")


def an(word: str) -> str:
    """'a' or 'an' before a word."""
    w = word.strip().lower()
    if w.startswith(("hour", "honest", "honour", "honor", "heir")):
        return "an"
    if w.startswith(_AN_EXCEPT):
        return "a"
    return "an" if w[:1] in "aeiou" else "a"


def latin(name: str, words: Dict[str, List[str]]) -> str:
    """A name the way science writes it, from the first describing word and the first thing word: Fluffius sockicus."""
    adjective = re.sub(r"[^a-z]", "", (words.get("adjective") or ["peculiar"])[0].lower()) or "peculiar"
    noun = re.sub(r"[^a-z]", "", (words.get("noun") or ["sock"])[0].lower()) or "sock"
    if adjective.endswith("y"):
        adjective = adjective[:-1] + "ius"
    elif adjective.endswith("ous"):
        adjective = adjective[:-3] + "osus"
    elif adjective.endswith("e"):
        adjective = adjective[:-1] + "us"
    elif not adjective.endswith("us"):
        adjective += "ius"
    noun = (noun[:-1] if noun[-1] in "aeiouy" else noun) + "icus"
    return adjective.capitalize() + " " + noun


def _cap(text: str) -> str:
    return text[:1].upper() + text[1:]


INTRO = "The story of {name}. By Professor Sasquatch. No relation."      # the title he reads first
OUTROS = (
    "Another triumph for science!",
    "I shall file it under Extremely Real.",
    "Remarkable. Simply remarkable. And no, I am not Bigfoot. I am simply big-boned.",
    "Splendid work, my young assistant. Simply splendid.",
    "I must dash. My feet are needed elsewhere. They are perfectly normal-sized feet.",
    "Case closed. And if anybody asks, it was a tweed jacket, not fur.",
    "Capital work! I shall put it in my filing cabinet, in the drawer marked Astonishing.",
    "Marvellous. The Royal Society of Creature Science will be green with envy.",
    "Jolly good show. Now, where did I leave my enormous slippers? Normal slippers. Normal-sized.",
    "Top hole, my young assistant. Simply top hole.",
    "By Jove, what a discovery. I need a cup of tea and a sit down.",
    "Bravo! Another case for the cabinet. It is getting rather full.",
    "Spiffing. Absolutely spiffing. My cousin will never believe it. No relation.",
    "And that, my dear assistant, is why we always carry a camera.",
    "Smashing work. I shall write to the newspapers at once.",
    "Exquisite. I have not been this excited since I found my own footprints. Normal footprints.",
    "Rather! A first-rate discovery, if I do say so myself.",
    "Tremendous. I shall tell everybody at the library. Quietly.",
    "What a find! Do not tell my cousin. He gets terribly jealous. No relation.",
    "Corking good science. Now, who would like a biscuit?",
)
# A food reads right in every line about it (mass or many, no "a"), and its last word is one a story
# would not use for anything else (a story that has it is taken to have said the food): no food ends
# in a thing word a child may pick ("cookie", "pancake"), "ice cream" is something a creature may be
# licking, so no food ends in "cream", and the book has "pudding" and "biscuit" in it.
FOODS = ("buttered toast", "blueberry muffins", "cheese on crackers", "spaghetti with sprinkles", "strawberry jelly",
         "toasted marshmallows", "apple pie", "banana bread", "warm porridge", "carrot cake", "jam on crumpets",
         "peanut butter and jam", "cucumber sandwiches", "clotted cream on scones", "fish fingers and custard",
         "ice cream and jelly", "treacle sponge", "mashed potatoes", "macaroni and cheese", "tomato soup", "fruit salad",
         "cinnamon buns", "lemon drizzle cake", "jam tarts", "bubble and squeak", "beans on toast", "marmalade sandwiches",
         "blackberry crumble", "iced buns", "spaghetti hoops", "carrot sticks with dip", "broccoli with cheese sauce",
         "banana splits", "scrambled eggs", "fish and chips", "sausage rolls", "lemon meringue pie", "corn on the cob",
         "chocolate fudge cake", "raspberry ripple", "cheese straws", "trifle", "eggy bread", "chocolate mousse",
         "rice cakes")
# the case file in the story: a line with its favourite food, a line with its special talent (each
# reads right with every food and talent, the model's own included)
FOOD_LINES = ("It loves {food} more than anything in the world.", "For tea it had {food}, which is its favourite food.",
              "Its favourite food is {food}, so we shared some.")
TALENT_LINES = ("Its special talent is {talent}, and it showed us twice.", "Then it showed us its special talent, which is {talent}.")
TALENTS = ("whistling backwards", "juggling jellybeans", "tap dancing", "hiding in plain sight", "the longest yawn ever",
           "playing the kazoo", "balancing spoons on its nose", "humming in the bath", "standing on one toe",
           "telling knock-knock jokes", "blowing enormous bubbles", "very polite bowing", "counting backwards from a hundred",
           "painting with its tail", "speaking fluent penguin", "doing the splits", "hiccuping in tune",
           "remembering everybody's birthday", "sneezing glitter", "walking on its hands", "snoring a lullaby",
           "finding lost socks", "tying its ears in a bow", "winking with both eyes", "hopping on one foot for an hour",
           "building towers of teacups", "guessing what is for dinner", "making rainbows in the bath",
           "purring like a kitten", "bouncing higher than a house", "telling the time by sniffing the air",
           "playing hopscotch backwards", "yodelling at the moon", "doing card tricks", "spinning plates", "moonwalking",
           "making friends with every duck", "sleeping standing up", "glowing in the dark", "singing opera in the shower",
           "riding a unicycle", "drawing perfect circles", "never ever getting lost", "reading upside down",
           "doing an excellent impression of a teapot", "tidying up in a flash", "stacking pancakes higher than a giraffe")


# ---- the professor's own book -------------------------------------------------------------------
# One sentence a line. {When}, {child}, {place}, {doing}, {name}, {a1} {a2} {v1} {v2} {n1} {n2};
# "{an n1}" is the word with its "a" or "an". A sentence is begun with a capital where it starts
# with a slot.
BOOK: Tuple[Tuple[str, ...], ...] = (
    ("{When}, {child} spotted something {a1} {place}.",
     "It was {name}, and it was {doing}!",
     "When it saw us, it began to {v1}, which is how {name} says hello.",
     "I said good day, and it gave me {an n1}, which was terribly kind.",
     "Then it tried to {v2} while balancing {an n2} on its head, which was most {a2}.",
     "{child} laughed so hard that {name} laughed too.",
     "Then it waved goodbye and tiptoed home for tea."),
    ("Field report, page one.",
     "{When}, {child} and I were {place}, and there was {name}, {doing}.",
     "It was ever so {a1}, and even more {a2}.",
     "We watched it {v1} three times, which is a world record.",
     "Then it found {an n1} and began to {v2} with it, very carefully.",
     "I dropped my notebook, not because I was surprised, but because my hands are simply big.",
     "{name} tucked {an n2} under its arm, gave a happy wave, and off it went.",
     "Splendid!"),
    ("{When}, {child} came running to tell me some news.",
     "Something {a1} was {doing} {place}!",
     "We tiptoed closer, and there it was: {name}.",
     "It looked at us and began to {v1}, so we began to {v1} too.",
     "Then it invited us to tea, and served it in {an n1}.",
     "For pudding there was {an a2} cake, with {an n2} on top.",
     "Before we left, it showed us how to {v2}, and it was very good at it.",
     "What {an a1}, {a2} day for science."),
    ("I shall never forget the day we met {name}.",
     "{When}, {child} found it {place}, {doing}.",
     "It was the most {a1} creature I have ever seen, apart from my own reflection.",
     "It likes to {v1} whenever it feels {a2}.",
     "We offered it {an n1}, and it was so pleased that it began to {v2}.",
     "Then it gave {child} {an n2} as a present, which is very good manners.",
     "I wrote it all down in my notebook, which is a perfectly normal-sized notebook."),
    ("{When}, {child} and I set out with my camera, a flask of cocoa and {an n1}.",
     "We had barely sat down {place} when we saw {name}, {doing}.",
     "It was {an a1} little thing, and very {a2} indeed.",
     "I tried to take a photograph, but it began to {v1}, and every photo came out blurry.",
     "Then it borrowed our {n1} and used it to {v2}, which I did not expect.",
     "{child} gave it {an n2}, and it gave {child} a big, {a1} hug.",
     "I am still not sure which of us was more surprised."),
    ("{When}, {child} spotted something {place}.",
     "At first I thought it was a Sasquatch, but no, no relation.",
     "It was {name}, {doing}, and it was ever so {a1}.",
     "It does not walk like you or me: it likes to {v1}, then {v2}, then {v1} again.",
     "It keeps {an n1} in one pocket and {an n2} in the other, just in case.",
     "{child} said it was the most {a2} thing in the whole world.",
     "I said it was the second most {a2} thing, after my tweed jacket.",
     "It winked at us, and then it was gone."),
    ("Science has a brand new creature, and it is all thanks to {child}.",
     "{When}, {name} was spotted {place}, {doing}.",
     "Its fur is {a1}, its feet are {a2}, and its favourite thing is {an n1}.",
     "When it is happy, it likes to {v1}.",
     "When it is very happy, it likes to {v2}.",
     "And when it is the happiest of all, it hides inside {an n2} and hums.",
     "If you ever meet one, simply say good afternoon and offer it a biscuit."),
    ("Gather round for today's lesson in creature science.",
     "{When}, {child} discovered {name} {place}.",
     "It was {doing}, which is not at all what I expected.",
     "Fact one: it is extremely {a1}.",
     "Fact two: it can {v1} faster than a jet plane, and {v2} slower than a snail.",
     "Fact three: it always carries {an n1} and {an n2}, just in case.",
     "Fact four: it is {a2}, and it does not mind who knows it.",
     "Class dismissed!"),
    ("{When}, something {a1} was happening {place}.",
     "{child} and I peeked round the corner, and there was {name}, {doing}.",
     "It began to {v1}, so I began to {v1} too, because a professor must be polite.",
     "Then it began to {v2}, which I simply could not do, as my feet are a perfectly normal size.",
     "It laughed {an a2} little laugh and handed {child} {an n1}.",
     "Then it climbed into {an n2} and fell fast asleep.",
     "We tiptoed away, so as not to wake it."),
    ("{When}, {child} and I went on an expedition {place}.",
     "We had not gone far when we spotted {name}, {doing}.",
     "It was ever so {a1}, and just a little bit {a2}, which is the very best way to be.",
     "It showed us how to {v1}, then how to {v2}, and we practised until teatime.",
     "{child} gave it {an n1}, and it gave us {an n2} in return.",
     "We shook hands, which took a while, as my hands are perfectly normal-sized, just rather hairy.",
     "Then off it went, and I wrote it all down in my notebook."),
    ("Dear friends at the Society of Extremely Real Creatures, I have news!",
     "{When}, {child} discovered a brand new creature {place}.",
     "It is called {name}, and when we found it, it was {doing}.",
     "It is {a1} from the tip of its nose to the end of its tail, and rather {a2} in between.",
     "It can {v1} beautifully, and it can {v2} even better.",
     "It never goes anywhere without {an n1} and {an n2}.",
     "Yours sincerely, Professor Sasquatch, no relation."),
    ("{When}, {child} found {name} {place}, {doing}.",
     "We invited it to tea, and it said yes in a very {a1} voice.",
     "It had three helpings and asked for more, which I thought was rather {a2}.",
     "Then it began to {v1}, and soon the teacups began to {v2} too.",
     "{child} passed it {an n1}, and it said thank you very much indeed.",
     "When it was time to go, it gave me {an n2} and a little wave.",
     "Now it comes to tea every Tuesday, and it always brings the biscuits."),
    ("There was a mystery at Cryptid Corner, and {child} was the one to solve it.",
     "Every morning, somebody left {an n1} on my doorstep.",
     "{When}, {child} hid {place} and waited.",
     "Along came {name}, {doing}, with another {n1} under its arm.",
     "It was so {a1}, and so {a2}, that we simply had to say hello.",
     "It was so pleased that it began to {v1}, and then to {v2}.",
     "Now it brings {an n2} as well, and we have a lovely time together."),
    ("{When}, we held a talent show {place}.",
     "First, {child} sang a lovely song, and everybody cheered.",
     "Then on came {name}, {doing}.",
     "It began to {v1} and {v2} at the same time, which is very hard indeed.",
     "Its costume was {a1}, its hat was {a2}, and it carried {an n1}.",
     "The judges gave it ten out of ten, and {an n2} as a prize.",
     "I came second, for dancing in my perfectly normal-sized shoes."),
)

_SLOT = re.compile(r"\{(an )?(When|child|place|doing|name|a1|a2|v1|v2|n1|n2)\}")


def _fill(line: str, facts: Dict[str, str]) -> str:
    def one(m: "re.Match[str]") -> str:
        value = facts[m.group(2)]
        return (an(value) + " " + value) if m.group(1) else value
    return _cap(_SLOT.sub(one, line))


def _facts(a: Dict[str, Any]) -> Dict[str, str]:
    w = a["words"]
    return {"When": _cap(_TIME[a["when"]]["says"]), "child": a["child"], "place": _PLACE[a["place"]]["says"],
            "doing": _DOING[a["doing"]]["says"], "name": a["name"],
            "a1": w["adjective"][0], "a2": w["adjective"][1], "v1": w["verb"][0], "v2": w["verb"][1],
            "n1": w["noun"][0], "n2": w["noun"][1]}


# ---- the rest of his case file: how big it is, what it smells of, its call, and how dangerous it is
# (never at all). Picked here, so that every case file is a little different; short, kind, and read
# on the page (he does not say them).
SIZES = ("About as big as a fridge", "Roughly the size of a teapot", "As tall as a giraffe's knees",
         "Small enough to sit in a wellington boot", "A little bigger than a bread bin", "About two and a half bananas long",
         "As big as a bus. A small bus", "Pocket-sized", "Exactly one professor high. No relation",
         "The size of a very large potato", "As long as a garden hose", "Taller than a lamp post, on tiptoe",
         "About as big as a sofa", "Small, but it thinks it is enormous", "The size of a loaf of bread",
         "As big as a bathtub", "Roughly one armchair", "As tall as a stack of eleven pancakes",
         "About the size of a beach ball", "As long as a canoe")
SMELLS = ("Buttered toast", "Fresh rain", "Strawberry jam", "Warm cookies", "Pine needles and peppermint", "Clean socks",
          "Cinnamon buns", "The seaside", "Popcorn", "Bubble bath", "Oranges", "Freshly cut grass", "Pancakes and syrup",
          "Crayons", "Hot chocolate", "Lemon sherbet", "A brand new library book", "Marshmallows", "Gingerbread",
          "Vanilla custard")
CALLS = ("Wibble-wobble!", "Hoo-hoo-hah!", "Bloop!", "Snorkety-snork!", "Pip-pip!", "Fiddle-dee-dee!", "Wheeeee!",
         "Boing-boing!", "Toot-toot!", "Hum-de-dum!", "Squeep!", "Brrrrumph!", "Tally-ho!", "Ooh-la-la!", "Zip-zap!",
         "Mrrrp?", "Honk-honk!", "Yoo-hoo!", "Bibbity-bop!", "Hic!")
DANGERS = ("None whatsoever. Extremely huggable", "Very low. It may tickle", "Low. It once borrowed a sock and gave it back",
           "Tiny. It is frightfully polite", "Zero. It is mostly fluff", "Slight. It may sit on your homework",
           "Hardly any. It hums lullabies", "Mild. It may lick your ear", "None. It says sorry to doors",
           "Small. It might eat your last biscuit", "Very small. It sneezes glitter", "Low. Watch out for surprise hugs",
           "Practically none. It hides from ladybirds", "Minimal. It may borrow your hat", "None at all. It brings its own napkin",
           "Low. It tells very long jokes", "Tiny. It only ever giggles", "Low. It may tidy your socks into a tower",
           "None. It waves at everybody", "Hardly any. It snores a little")


def _frame(a: Dict[str, Any], rng: Any) -> Dict[str, Any]:
    """What goes round every story: the name, its Latin, the professor's first and last line, and
    the rest of his case file."""
    return {"name": a["name"], "latin": latin(a["name"], a["words"]), "words": a["words"], "swapped": list(a.get("swapped") or []),
            "intro": _cap(INTRO.format(name=a["name"])), "outro": rng.choice(OUTROS),
            "size": rng.choice(SIZES), "smell": rng.choice(SMELLS), "call": rng.choice(CALLS), "danger": rng.choice(DANGERS)}


def _mentions(text: str, thing: str, last_word: bool = False) -> bool:
    """Does the story speak of this? The whole of it; or, for a food, its last word (pancakes, for
    blueberry pancakes) when that is a word of five letters or more."""
    low, thing = text.lower(), thing.lower().strip()
    if not thing or thing in low:
        return True
    last = (re.findall(r"[^\W\d_]+", thing) or [""])[-1]
    one = last[:-1] if last.endswith("s") and not last.endswith("ss") and len(last) > 5 else last    # (one pancake or many)
    return last_word and len(one) >= 5 and has_word(text, one)


def with_case_file(sentences: List[str], food: str, talent: str, rng: Any) -> List[str]:
    """The story with its case file in it: a line with the favourite food and one with the special
    talent, each just before the last sentence, where the story does not speak of them already."""
    told = list(sentences)
    whole = " ".join(told)
    for thing, lines, slot in ((food, FOOD_LINES, "food"), (talent, TALENT_LINES, "talent")):
        if thing and not _mentions(whole, thing, last_word=slot == "food"):
            told.insert(max(1, len(told) - 1), rng.choice(lines).format(**{slot: thing}))
    return told


def book(a: Dict[str, Any], rng: Optional[Any] = None, page: Optional[int] = None) -> Dict[str, Any]:
    """A story from the professor's own book, with the child's words in it."""
    rng = rng or random
    facts = _facts(a)
    lines = BOOK[page if page is not None else rng.randrange(len(BOOK))]
    told = _frame(a, rng)
    food, talent = rng.choice(FOODS), rng.choice(TALENTS)
    told.update({"sentences": with_case_file([_fill(line, facts) for line in lines], food, talent, rng), "food": food,
                 "talent": talent, "source": "book"})
    return told


# ---- the look at what the model wrote --------------------------------------------------------
_KEEP = set(".,!?'\"-:;() \n")
# a note: "Favourite food: ...", "Special talent: ..."; and any other the model makes up ("Favourite drink: ...",
# "Danger level: ..."), which is dropped: it would be read out as if it were part of the story
# (at the start of a line or of a sentence only: "its special talent: whistling" inside a sentence is the story's own)
_NOTE = re.compile(r"(?:^[ \t]*|(?<=[.!?])[ \t]+)(?:[-•][ \t]*)?(favou?rite\s+[a-z]+|special\s+[a-z]+|danger\s+level|habitat|diet)\s*[:\-]\s*([^\n]*)",
                   re.IGNORECASE | re.MULTILINE)
_ABBREVIATIONS = ("Dr.", "Mr.", "Mrs.", "Ms.", "St.", "Prof.", "e.g.", "i.e.", "etc.")
_SENTENCE = re.compile(r"[^.!?]*[.!?]+[\"')]*|[^.!?]+$")


def _plain(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    for a, b in (("‘", "'"), ("’", "'"), ("“", '"'), ("”", '"'), ("–", ", "), ("—", ", ")):
        text = text.replace(a, b)
    text = re.sub(r"[*#_`~>|\[\]{}<]", " ", text)
    text = "".join(ch for ch in text if ch in _KEEP or unicodedata.category(ch)[0] in "LMN")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" +([,.!?;:])", r"\1", text)
    text = re.sub(r",(?:\s*,)+", ",", text)
    return "\n".join(line.strip() for line in text.split("\n"))


def sentences_of(text: str) -> List[str]:
    """A paragraph, a sentence at a time."""
    held = text
    for ab in _ABBREVIATIONS:
        held = held.replace(ab, ab.replace(".", "․"))
    found = [p.strip().replace("․", ".") for p in _SENTENCE.findall(held)]
    return [p for p in found if re.search(r"[^\W\d_]", p)]


def _halves(sentence: str) -> Optional[List[str]]:
    """A sentence too long for one go of the voice, cut in two where it can be: at ', and', ';' or ','."""
    middle = len(sentence) / 2
    cuts = [m for m in re.finditer(r",\s+and\s+|;\s+|,\s+", sentence)]
    if not cuts:
        return None
    m = min(cuts, key=lambda c: abs(c.start() - middle))
    first = sentence[:m.start()].rstrip(" ,;") + "."
    rest = sentence[m.end():].strip()
    if len(first) > SENTENCE_MOST or len(rest) > SENTENCE_MOST or len(first.split()) < 3 or len(rest.split()) < 3:
        return None
    return [first, _cap(rest)]


def _forms(word: str) -> List[str]:
    """A word as a story may bend it: hop, hops, hopped, hopping; dance, dancing; fluffy, fluffier."""
    w = word.lower()
    forms = {w, w + "s", w + "es", w + "ed", w + "d", w + "ing", w + "er", w + "est", w + "ly"}
    if w.endswith("e"):
        forms |= {w[:-1] + "ing", w[:-1] + "er", w[:-1] + "est"}
    if w.endswith("y"):
        forms |= {w[:-1] + "ies", w[:-1] + "ied", w[:-1] + "ier", w[:-1] + "iest", w[:-1] + "ily"}
    if re.search(r"[^aeiou][aeiou][bdgklmnprtz]$", w):
        forms |= {w + w[-1] + "ed", w + w[-1] + "ing", w + w[-1] + "er", w + w[-1] + "y"}
    return sorted(forms, key=len, reverse=True)


def has_word(text: str, word: str) -> bool:
    low = text.lower()
    return re.search(r"(?<![^\W_])(" + "|".join(re.escape(f) for f in _forms(word)) + r")(?![^\W_])", low) is not None


def _note(value: str) -> str:
    value = value.strip().strip(" .!,;:\"'")
    words = value.split()
    if not 1 <= len(words) <= NOTE_WORDS or _blocked(value) or not re.match(r"^[^\W\d_][\w '\-,]*$", value):
        return ""
    return value[:1].lower() + value[1:] if not value[:2].isupper() else value


def check(text: Any, a: Dict[str, Any]) -> Tuple[bool, str, Dict[str, Any]]:
    """The code's look at a story the model wrote, before any child hears it.
    (ok, why not, {sentences, food, talent})."""
    if not isinstance(text, str) or not text.strip():
        return False, "nothing written", {}
    plain = _plain(text)
    notes: Dict[str, str] = {}
    for m in _NOTE.finditer(plain):
        label = " ".join(m.group(1).lower().split())
        kind = "food" if label in ("favourite food", "favorite food") else ("talent" if label == "special talent" else "")
        if kind:
            notes.setdefault(kind, _note(m.group(2)))
    story = _NOTE.sub("", plain)
    lines = [line.strip() for line in story.split("\n") if line.strip()]
    lines = [line for line in lines if not re.match(r"^(title|story|report|field report|case file)\s*:", line, re.IGNORECASE) or
             re.search(r"[.!?]$", line) and len(line.split()) > 8]
    lines = [re.sub(r"^(title|story|report|field report|case file)\s*:\s*", "", line, flags=re.IGNORECASE) for line in lines]
    if len(lines) > 1 and not re.search(r"[.!?\"']$", lines[0]) and len(lines[0].split()) <= 10:
        lines = lines[1:]                                # a title above the story
    said: List[str] = []
    for sentence in sentences_of(" ".join(lines)):
        if len(sentence) <= SENTENCE_MOST:
            said.append(sentence)
            continue
        halves = _halves(sentence)
        if not halves:
            return False, "a sentence too long to say", {}
        said.extend(halves)
    parsed = {"sentences": said, "food": notes.get("food") or "", "talent": notes.get("talent") or ""}
    words = sum(len(s.split()) for s in said)
    whole = " ".join(said)
    if _blocked(whole) or _blocked(parsed["food"]) or _blocked(parsed["talent"]):
        return False, "a word not for this game", parsed
    if not SENTENCES[0] <= len(said) <= SENTENCES[1]:
        return False, f"{len(said)} sentences", parsed
    if not STORY_WORDS[0] <= words <= STORY_WORDS[1]:
        return False, f"{words} words", parsed
    core = _core(a["name"]).lower()
    last = core.split()[-1] if core.split() else core
    if core not in whole.lower() and not (len(last) >= 5 and has_word(whole, last)):
        return False, "the name is not in it", parsed
    every = [w for kind in KINDS for w in a["words"][kind]]
    own = a.get("own") or every
    if sum(1 for w in every if has_word(whole, w)) < math.ceil(len(every) * 2 / 3) or \
            sum(1 for w in own if has_word(whole, w)) < math.ceil(len(own) * 2 / 3):
        return False, "the child's words are not in it", parsed
    return True, "", parsed


# ---- the professor's instructions to the model ---------------------------------------------------
PROMPT = (
    "You are Professor Sasquatch, a very posh and very polite professor at Cryptid Corner. You write funny "
    "make-believe stories for small children about the silly creatures they discover and draw. You are definitely "
    "NOT Bigfoot: you are simply big-boned. Whenever Sasquatch or Bigfoot comes up, you say \"no relation\". "
    "(Secretly you are a Sasquatch and very bad at hiding it, with your big feet and the fur you call a tweed "
    "jacket, but you never admit it.)\n\n"
    "First fill in the creature's case file, two lines exactly as in the example: its favourite food and its special "
    "talent. Then write the story you will read aloud to the child about the discovery, like the example: 6 to 8 "
    "short sentences, at most 130 words, told by you, with its favourite food and its special talent in it. "
    "Plain sentences only: no title, no list, no questions, no emoji. "
    "Silly, warm and happy. Nothing scary, sad, gross or rude. Nobody is hurt, lost, chased, frightened or eaten. "
    "Simple words a five-year-old knows. Use the creature's name, and every one of the child's words exactly as "
    "it is written. Never call the child he or she: use the child's name, or my young assistant.\n\n"
    "EXAMPLE\n"
    "Facts: The child: Kid 1. The creature: the Wobbly Muffin-Snorkel. Where: down by the lake. When: one sunny "
    "afternoon. Doing: flying a kite. Describing words: wobbly, shiny. Doing words: hop, giggle. Thing words: "
    "spoon, hat.\n"
    "Case file:\n"
    "Favourite food: blueberry muffins\n"
    "Special talent: hopping backwards\n"
    "Story:\n"
    "One sunny afternoon, Kid 1 and I were strolling down by the lake when we saw something wobbly in the sky. "
    "It was the Wobbly Muffin-Snorkel, flying a kite! It wore a shiny hat and held the string with a spoon, which "
    "I thought was most clever. When it saw us, it began to hop up and down and giggle. Then it showed us its "
    "special talent, hopping backwards all the way round the lake. I said good afternoon and raised my hat, which "
    "is very polite and not at all hairy. We shared a plate of blueberry muffins, its favourite food, and laughed "
    "until teatime. A splendid day for science!"
)


def messages(a: Dict[str, Any]) -> List[Dict[str, str]]:
    """What the model is sent: the professor's instructions, then the facts of the discovery."""
    w = a["words"]
    facts = " ".join([
        f"Facts: The child: {a['child']}.",
        f"The creature: {a['name']}.",
        f"Where: {_PLACE[a['place']]['says']}.",
        f"When: {_TIME[a['when']]['says']}.",
        f"Doing: {_DOING[a['doing']]['says']}.",
    ] + [f"{SAYS_KIND[kind]}: {', '.join(w[kind])}." for kind in KINDS])
    return [{"role": "system", "content": PROMPT}, {"role": "user", "content": facts + "\nCase file:"}]


def _send(url: str, body: Dict[str, Any], timeout: float = DEADLINE) -> Dict[str, Any]:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode())


class Writer:
    """Writes one story at a time: the model's when it can, checked; the book's when not."""

    def __init__(self, engine: Callable[[], str], model: Callable[[], str], send: Optional[Callable[..., Dict[str, Any]]] = None,
                 clock: Callable[[], float] = time.monotonic, deadline: float = DEADLINE):
        self._engine = engine
        self._model = model
        self._send = send or _send
        self._clock = clock
        self._deadline = deadline
        self._one = threading.Lock()
        self._warmed = -1e9

    def on(self) -> bool:
        return bool((self._model() or "").strip() and (self._engine() or "").strip())

    def warm(self) -> bool:
        """Have the model loaded now (a word asked of it, in a thread of its own), so that the story
        written a few minutes later does not wait for the loading. At most once in WARM_EVERY
        seconds. True when it was asked."""
        if not self.on() or self._clock() - self._warmed < WARM_EVERY:
            return False
        self._warmed = self._clock()

        def ask() -> None:
            try:
                self._send((self._engine() or "").strip().rstrip("/") + "/v1/chat/completions", {
                    "model": (self._model() or "").strip(), "messages": [{"role": "user", "content": "Hello"}],
                    "max_tokens": 1, "stream": False}, 90.0)
            except Exception as e:                     # it will be asked again with the story
                logger.info("cryptid warm-up: %s", type(e).__name__)
        threading.Thread(target=ask, name="cryptid-warm", daemon=True).start()
        return True

    def _ask(self, a: Dict[str, Any], timeout: float) -> str:
        said = self._send((self._engine() or "").strip().rstrip("/") + "/v1/chat/completions", {
            "model": (self._model() or "").strip(), "messages": messages(a), "max_tokens": TOKENS,
            "temperature": WARMTH, "top_p": 0.95, "stream": False}, timeout)
        return str(said["choices"][0]["message"]["content"] or "")

    def write(self, a: Dict[str, Any], rng: Optional[Any] = None) -> Dict[str, Any]:
        """{name, latin, words, swapped, intro, sentences, outro, food, talent, source, why, took}."""
        rng = rng or random
        began = self._clock()
        why = "off"
        with self._one:
            if self.on():
                why = ""
                for _ in range(2):
                    left = self._deadline - (self._clock() - began)
                    if left <= 1:
                        why = why or "late"
                        break
                    try:
                        text = self._ask(a, left)
                    except Exception as e:                 # down, refused, too slow, or not an answer
                        why = "late" if "timed out" in str(e).lower() or isinstance(e, TimeoutError) else "failed"
                        break
                    if self._clock() - began > self._deadline:
                        why = "late"
                        break
                    ok, why, parsed = check(text, a)
                    if ok:
                        told = _frame(a, rng)
                        food, talent = parsed["food"] or rng.choice(FOODS), parsed["talent"] or rng.choice(TALENTS)
                        told.update({"sentences": with_case_file(parsed["sentences"], food, talent, rng), "food": food,
                                     "talent": talent, "source": "model", "why": "", "took": round(self._clock() - began, 1)})
                        logger.info("cryptid story: written in %.1f s", told["took"])
                        return told
                    why = "check: " + why
                    if self._deadline - (self._clock() - began) < SECOND_TRY:
                        break
            told = book(a, rng)
            told.update({"why": why, "took": round(self._clock() - began, 1)})
            logger.info("cryptid story: from the book (%s) in %.1f s", why or "-", told["took"])
            return told


# ---- the cabinet: every case file, kept on the box ---------------------------------------------------
# A case file is sent back by the page once its story has come, to be filed in the professor's
# cabinet and read again later on any screen. Everything in it was made by this game (the story by the
# model and looked at above, or from his book), and it is looked at again here all the same, since it
# will be shown and read aloud again: plain text of a sensible length, nothing on the list of what is
# not for this game, the places, times and doings from the game's own lists, the drawing a drawing.
CASE_SENTENCES = (1, 16)
CASE_LINE_MOST = 220
_FRIEND = re.compile(r"^[a-z]{2,24}$")
_LATIN = re.compile(r"^[A-Za-z][a-z]*(?: [a-z]+)?$")
SOURCES = ("model", "book", "page")
EARLIEST = 1767225600.0            # 2026-01-01: a case found before Cryptid Corner was made is not one


def _case_line(value: Any, most: int = CASE_LINE_MOST) -> Optional[str]:
    """A line of a case file as it is kept: plain text (spaces made single), '' for nothing; None
    when it cannot be kept."""
    if value is None or value == "":
        return ""
    if not isinstance(value, str):
        return None
    text = " ".join(unicodedata.normalize("NFC", value).split())
    if len(text) > most or any(ord(ch) < 32 or ch in "<>{}" for ch in text) or _blocked(text):
        return None
    return text


def kept_case(body: Any, now: Optional[float] = None) -> Optional[Dict[str, Any]]:
    """A case file sent to be filed, made plain: {name, child, place, when, doing, words, latin, intro,
    sentences, outro, food, talent, size, smell, call, danger, source, friend, found, drawing}; None
    when it is not one. `found` is when it was discovered, in seconds (the page sends milliseconds)."""
    from doodle import drawing as plain_drawing
    if not isinstance(body, dict):
        return None
    now = time.time() if now is None else now
    name = creature_name(body.get("name"))
    place, when, doing = _PLACE.get(body.get("place")), _TIME.get(body.get("when")), _DOING.get(body.get("doing"))
    child = body.get("child") or ""
    if not name or not (place and when and doing) or not isinstance(child, str) or (child and _child(child) != child):
        return None
    words = body.get("words")
    if not isinstance(words, dict):
        return None
    plain_words: Dict[str, List[str]] = {}
    for kind in KINDS:
        given = words.get(kind)
        if not isinstance(given, list) or not 1 <= len(given) <= WORDS_MOST or not all(isinstance(w, str) for w in given):
            return None
        kept = [w if w in _LISTED[kind] else typed_word(w) for w in given]
        if not all(kept):
            return None
        plain_words[kind] = kept
    sentences = body.get("sentences")
    if not isinstance(sentences, list) or not CASE_SENTENCES[0] <= len(sentences) <= CASE_SENTENCES[1]:
        return None
    said = [_case_line(x) for x in sentences]
    if not all(said):
        return None
    lines = {key: _case_line(body.get(key), most) for key, most in (("intro", CASE_LINE_MOST), ("outro", CASE_LINE_MOST), ("food", 80),
                                                                   ("talent", 80), ("size", 100), ("smell", 100), ("call", 40), ("danger", 100))}
    if any(v is None for v in lines.values()):
        return None
    latin_name, source, friend = body.get("latin") or "", body.get("source") or "", body.get("friend") or ""
    if not isinstance(latin_name, str) or (latin_name and (len(latin_name) > 60 or not _LATIN.match(latin_name))):
        return None
    if source not in SOURCES + ("",) or not isinstance(friend, str) or (friend and not _FRIEND.match(friend)):
        return None
    try:
        found = float(body.get("at")) / 1000.0
    except (TypeError, ValueError):
        found = now
    if not EARLIEST <= found <= now + 86400:              # (this also turns away NaN)
        found = now
    made = plain_drawing(body.get("drawing")) or {"start": [], "lines": [], "eyes": [], "parts": []}
    return {"name": name, "child": child, "place": place["key"], "when": when["key"], "doing": doing["key"], "words": plain_words,
            "latin": latin_name, "sentences": said, **lines, "source": source, "friend": friend, "found": round(found, 3), "drawing": made}
