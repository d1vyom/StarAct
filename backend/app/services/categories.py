"""Canonical write registry; unknown historical values remain readable."""
CATEGORIES = {
    "kraft_paper": "Kraft Paper", "corrugated_boxes": "Corrugated Boxes",
    "duplex_board": "Duplex Board", "newsprint": "Newsprint",
    "tissue_paper": "Tissue Paper", "copier_paper": "Copier Paper",
    "packaging_materials": "Packaging Materials", "paper_mill": "Paper Mill",
    "construction": "Construction", "industrial_supplies": "Industrial Supplies",
    "food_wholesale": "Food Wholesale", "textiles": "Textiles",
    "electronics": "Electronics", "agriculture": "Agriculture",
    "printing": "Printing", "business_services": "Business Services", "general": "Other",
}


def validate_category(value: str) -> str:
    if value not in CATEGORIES:
        raise ValueError('Choose a supported business category')
    return value
