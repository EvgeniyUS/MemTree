from item.models import Item


WELCOME_TEXT = (
    "Welcome to MemTree!\n"
    "\n"
    "This is a tree of text notes: every note can hold nested notes with no "
    "depth limit.\n"
    "Start small: press «Add» and create your first note 🌱\n"
    "\n"
    "Tips are in the nested notes below. More on the Help page: [Help](/user-help/)."
)

WHY_TEXT = (
    "What it is for\n"
    "\n"
    "The tree structure is handy for plans, ideas, lists and any hierarchy: "
    "notes can nest as deep as you like, so a whole project lives in one place."
)

CONTROLS_TEXT = (
    "Controls\n"
    "\n"
    "• First click highlights a note in green (only one at a time). «Add» "
    "without selection creates a top-level note; with a green note — a nested one.\n"
    "• Second click marks notes in yellow: one or many at a time. «Delete» "
    "removes the marked notes, «Move» moves them under the green parent (with no "
    "parent selected — to the top of the tree). «Delete nested» and «Move nested» "
    "act on the whole branch under the green note.\n"
    "• «Edit» opens a fullscreen Markdown editor for the green note: headings, "
    "lists, code blocks with syntax highlighting, tables, quotes and images.\n"
    "• The arrow collapses or expands a branch. «Search» in the header looks "
    "through the whole tree."
)

NEXT_TEXT = (
    "Next steps\n"
    "\n"
    "• Embed one note into another: copy its uuid with a click on the editor "
    "title and put it in braces: {{uuid}}. The marker is replaced with the "
    "content of that note.\n"
    "• Export and import the whole tree as JSON in the menu under your "
    "username.\n"
    "\n"
    "Questions and feedback: eugene.v.us@gmail.com"
)


def seed_welcome_items(user):
    """Create a small welcome tree for a freshly registered user."""
    welcome = Item.objects.create(user=user, text=WELCOME_TEXT, collapsed=False)
    for text in (WHY_TEXT, CONTROLS_TEXT, NEXT_TEXT):
        Item.objects.create(user=user, parent=welcome, text=text)
