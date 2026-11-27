"""Constants for Bambu Auto Filament Organiser."""

from __future__ import annotations

DOMAIN = "bambu_filament_organiser"
NAME = "Bambu Auto Filament Organiser"
BAMBU_DOMAIN = "bambu_lab"

STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1

PLATFORMS = ["sensor", "select", "binary_sensor"]

# config entry data
CONF_BAMBU_ENTRY = "bambu_entry_id"
CONF_PRINTER_NAME = "printer_name"
CONF_ENTITIES = "entities"

# entity roles found on the Bambu Lab integration
ROLE_STATUS = "print_status"
ROLE_WEIGHT = "print_weight"
ROLE_PROGRESS = "print_progress"
ROLE_TASK = "subtask_name"
ROLE_ACTIVE_TRAY = "active_tray"
PRINTER_ROLES = (ROLE_STATUS, ROLE_WEIGHT, ROLE_PROGRESS, ROLE_TASK, ROLE_ACTIVE_TRAY)
# shown on the dashboard card only, read straight from Home Assistant by the card
DISPLAY_ROLES = (
    "remaining_time", "end_time", "nozzle_temp", "target_nozzle_temp", "bed_temp",
    "target_bed_temp", "current_layer", "total_layers",
)
REQUIRED_ROLES = (ROLE_STATUS, ROLE_WEIGHT)
# tray roles are "tray:<slot>", e.g. "tray:1", "tray:2-3", "tray:ext"
TRAY_PREFIX = "tray:"

# options
CONF_LOW_THRESHOLD = "low_threshold"
CONF_NOTIFY_TARGETS = "notify_targets"
CONF_PERSISTENT = "persistent_notification"
CONF_AUTO_ASSIGN = "auto_assign"
CONF_COUNT_FAILED = "count_failed"
DEFAULT_LOW_THRESHOLD = 200
DEFAULT_PERSISTENT = True
DEFAULT_AUTO_ASSIGN = True
DEFAULT_COUNT_FAILED = True
CONF_ENERGY_PRICE = "energy_price"
CONF_PRINTER_POWER = "printer_power"
CONF_ENERGY_SENSOR = "energy_sensor"
DEFAULT_ENERGY_PRICE = 0.20  # per kWh, in the Home Assistant currency
DEFAULT_PRINTER_POWER = 100  # W, average draw of a Bambu Lab A1 / P1 while printing PLA

# printer states (lower case, from the Bambu Lab integration)
RUNNING_STATES = ("running", "pause", "prepare", "slicing", "init")
DONE_STATES = ("finish", "failed")

UNASSIGNED = "unassigned"
EXT = "ext"

# spool data
MATERIALS = [
    "PLA", "PLA+", "PLA Matte", "PLA Silk", "PLA Wood", "PLA Marble", "PLA-CF",
    "PETG", "PETG HF", "PETG-CF", "ABS", "ASA", "ASA-CF", "TPU", "PA", "PC", "PVA", "Other",
]
FINISHES = ["", "matte", "silk", "wood", "marble", "galaxy", "rainbow", "neon", "clear"]

# empty spool weights measured by users on forums (g), used until the user weighs their own
DEFAULT_TARES = {"bambu lab": 250, "bambu": 250, "sunlu": 200, "prusament": 193, "esun": 220}
GENERIC_TARE = 200

# colour distance (weighted RGB) under which two colours count as the same filament
COLOR_MATCH = 60

SIGNAL_UPDATE = f"{DOMAIN}_update"
PANEL_URL = "filament-organiser"
STATIC_URL = f"/{DOMAIN}_static"
